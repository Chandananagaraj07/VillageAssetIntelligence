
import os
import uuid
from datetime import date
from pathlib import Path

from dotenv import load_dotenv
from fastapi import (
    FastAPI,
    HTTPException,
    Depends,
    UploadFile,
    File,
    Query
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from database import supabase
from models import Asset, MaintenanceRecord, MaintenanceStatusUpdate

load_dotenv()

app = FastAPI(title="Village Asset Intelligence System")

ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").strip().lower()
BUCKET_NAME = "asset-images"
MAX_IMAGE_SIZE = 5 * 1024 * 1024

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
}

security = HTTPBearer(auto_error=False)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5500",
        "http://127.0.0.1:5500"
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"]
)


# ---------------- AUTHENTICATION ----------------

def require_admin(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if not credentials:
        raise HTTPException(
            status_code=401,
            detail="Authentication required"
        )

    if not ADMIN_EMAIL:
        raise HTTPException(
            status_code=500,
            detail="ADMIN_EMAIL is not configured in backend .env"
        )

    try:
        user_response = supabase.auth.get_user(
            credentials.credentials
        )

        user = user_response.user

        if not user or not user.email:
            raise HTTPException(
                status_code=401,
                detail="Invalid authentication token"
            )

        if user.email.strip().lower() != ADMIN_EMAIL:
            raise HTTPException(
                status_code=403,
                detail="Administrator access only"
            )

        return user

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session. Please log in again."
        )


# ---------------- AUDIT LOG HELPERS ----------------

def create_audit_log(
    asset_id,
    asset_name,
    action,
    old_data,
    new_data,
    user
):
    """
    Store asset activity in the asset_audit_logs table.
    Audit logging errors are reported without interrupting
    an otherwise successful asset operation.
    """

    try:
        log_data = {
            "asset_id": asset_id,
            "asset_name": asset_name,
            "action": action,
            "old_data": old_data,
            "new_data": new_data,
            "performed_by": (
                user.email if user and user.email else "Unknown"
            )
        }

        supabase.table("asset_audit_logs").insert(
            log_data
        ).execute()

    except Exception as error:
        print("AUDIT LOG ERROR:", error)


def get_asset_by_id(asset_id):
    response = supabase.table("assets").select("*").eq(
        "id", asset_id
    ).execute()

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Asset not found"
        )

    return response.data[0]


# ---------------- IMAGE STORAGE HELPERS ----------------

def remove_stored_image(image_path):
    if not image_path:
        return

    try:
        supabase.storage.from_(BUCKET_NAME).remove([image_path])
    except Exception as error:
        print("Image cleanup warning:", error)


# ---------------- HOME ----------------

@app.get("/")
def home():
    return {
        "message": "Village Asset Intelligence System is running"
    }


# ---------------- ASSET MANAGEMENT ----------------

@app.get("/assets")
def get_assets(user=Depends(require_admin)):
    try:
        response = supabase.table("assets").select("*").order(
            "id", desc=True
        ).execute()

        return response.data

    except Exception as error:
        print("Asset retrieval error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve assets"
        )


@app.post("/assets")
def add_asset(
    asset: Asset,
    user=Depends(require_admin)
):
    try:
        response = supabase.table("assets").insert(
            asset.model_dump()
        ).execute()

        if not response.data:
            raise HTTPException(
                status_code=500,
                detail="Asset could not be created"
            )

        created_asset = response.data[0]

        create_audit_log(
            asset_id=created_asset.get("id"),
            asset_name=created_asset.get("asset_name"),
            action="ASSET_CREATED",
            old_data=None,
            new_data=created_asset,
            user=user
        )

        return response.data

    except HTTPException:
        raise

    except Exception as error:
        print("Asset creation error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to add asset"
        )


# ---------------- ASSET IMAGE UPLOAD ----------------

@app.post("/assets/{asset_id}/image")
async def upload_asset_image(
    asset_id: int,
    image: UploadFile = File(...),
    user=Depends(require_admin)
):
    try:
        asset_response = supabase.table("assets").select(
            "*"
        ).eq("id", asset_id).execute()

        if not asset_response.data:
            raise HTTPException(
                status_code=404,
                detail="Asset not found"
            )

        existing_asset = asset_response.data[0]

        if image.content_type not in ALLOWED_TYPES:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, PNG and WEBP images are allowed."
            )

        image_data = await image.read()

        if not image_data:
            raise HTTPException(
                status_code=400,
                detail="The selected image is empty."
            )

        if len(image_data) > MAX_IMAGE_SIZE:
            raise HTTPException(
                status_code=400,
                detail="Image must be smaller than 5 MB."
            )

        extension = ALLOWED_TYPES[image.content_type]

        image_path = (
            f"assets/{asset_id}/{uuid.uuid4().hex}{extension}"
        )

        supabase.storage.from_(BUCKET_NAME).upload(
            image_path,
            image_data,
            file_options={
                "content-type": image.content_type,
                "upsert": "true"
            }
        )

        public_url = supabase.storage.from_(
            BUCKET_NAME
        ).get_public_url(image_path)

        if isinstance(public_url, dict):
            public_url = (
                public_url.get("publicUrl")
                or public_url.get("publicURL")
            )

        if not public_url:
            remove_stored_image(image_path)
            raise HTTPException(
                status_code=500,
                detail="Unable to generate image URL."
            )

        old_path = existing_asset.get("image_path")

        update_response = supabase.table("assets").update({
            "image_url": public_url,
            "image_path": image_path
        }).eq("id", asset_id).execute()

        if not update_response.data:
            remove_stored_image(image_path)
            raise HTTPException(
                status_code=500,
                detail="Unable to save image information."
            )

        updated_asset = update_response.data[0]

        create_audit_log(
            asset_id=asset_id,
            asset_name=existing_asset.get("asset_name"),
            action="ASSET_IMAGE_UPLOADED",
            old_data={
                "image_url": existing_asset.get("image_url"),
                "image_path": old_path
            },
            new_data={
                "image_url": public_url,
                "image_path": image_path
            },
            user=user
        )

        if old_path and old_path != image_path:
            remove_stored_image(old_path)

        return {
            "message": "Asset image uploaded successfully",
            "image_url": public_url,
            "image_path": image_path
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Image upload error:", error)
        raise HTTPException(
            status_code=500,
            detail="Image upload failed. Check Supabase Storage configuration."
        )


# ---------------- DELETE ASSET IMAGE ----------------

@app.delete("/assets/{asset_id}/image")
def delete_asset_image(
    asset_id: int,
    user=Depends(require_admin)
):
    try:
        asset = get_asset_by_id(asset_id)

        image_path = asset.get("image_path")

        if not image_path:
            raise HTTPException(
                status_code=404,
                detail="No image is attached to this asset"
            )

        supabase.table("assets").update({
            "image_url": None,
            "image_path": None
        }).eq("id", asset_id).execute()

        create_audit_log(
            asset_id=asset_id,
            asset_name=asset.get("asset_name"),
            action="ASSET_IMAGE_DELETED",
            old_data={
                "image_url": asset.get("image_url"),
                "image_path": image_path
            },
            new_data={
                "image_url": None,
                "image_path": None
            },
            user=user
        )

        remove_stored_image(image_path)

        return {
            "message": "Asset image deleted successfully"
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Image deletion error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to delete asset image"
        )


# ---------------- UPDATE ASSET ----------------

@app.put("/assets/{asset_id}")
def update_asset(
    asset_id: int,
    asset: Asset,
    user=Depends(require_admin)
):
    try:
        old_asset = get_asset_by_id(asset_id)

        updated_data = asset.model_dump()

        response = supabase.table("assets").update(
            updated_data
        ).eq("id", asset_id).execute()

        if not response.data:
            raise HTTPException(
                status_code=404,
                detail="Asset not found"
            )

        updated_asset = response.data[0]

        create_audit_log(
            asset_id=asset_id,
            asset_name=updated_asset.get("asset_name"),
            action="ASSET_UPDATED",
            old_data=old_asset,
            new_data=updated_asset,
            user=user
        )

        return response.data

    except HTTPException:
        raise

    except Exception as error:
        print("Asset update error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to update asset"
        )


# ---------------- DELETE ASSET ----------------

@app.delete("/assets/{asset_id}")
def delete_asset(
    asset_id: int,
    user=Depends(require_admin)
):
    try:
        old_asset = get_asset_by_id(asset_id)

        response = supabase.table("assets").delete().eq(
            "id", asset_id
        ).execute()

        if not response.data:
            raise HTTPException(
                status_code=404,
                detail="Asset not found"
            )

        create_audit_log(
            asset_id=asset_id,
            asset_name=old_asset.get("asset_name"),
            action="ASSET_DELETED",
            old_data=old_asset,
            new_data=None,
            user=user
        )

        remove_stored_image(old_asset.get("image_path"))

        return {
            "message": "Asset deleted successfully"
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Asset deletion error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to delete asset"
        )


# ---------------- ASSET AUDIT HISTORY ----------------

@app.get("/audit-logs")
def get_audit_logs(
    asset_id: int = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    user=Depends(require_admin)
):
    try:
        query = supabase.table("asset_audit_logs").select(
            "*"
        )

        if asset_id is not None:
            query = query.eq("asset_id", asset_id)

        response = query.order(
            "performed_at",
            desc=True
        ).limit(limit).execute()

        return response.data

    except Exception as error:
        print("Audit history retrieval error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve asset audit history"
        )


# ---------------- MAINTENANCE MANAGEMENT ----------------

@app.get("/maintenance")
def get_maintenance_records(user=Depends(require_admin)):
    try:
        response = supabase.table("maintenance_records").select(
            "*, assets(asset_name, village_name, category)"
        ).order("id", desc=True).execute()

        return response.data

    except Exception as error:
        print("Maintenance retrieval error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve maintenance records"
        )


@app.post("/maintenance")
def add_maintenance_record(
    record: MaintenanceRecord,
    user=Depends(require_admin)
):
    try:
        asset = supabase.table("assets").select("id").eq(
            "id", record.asset_id
        ).execute()

        if not asset.data:
            raise HTTPException(
                status_code=404,
                detail="Asset not found"
            )

        response = supabase.table("maintenance_records").insert(
            record.model_dump(exclude_none=True, mode="json")
        ).execute()

        return response.data

    except HTTPException:
        raise

    except Exception as error:
        print("Maintenance creation error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to create maintenance request"
        )


@app.put("/maintenance/{record_id}")
def update_maintenance_status(
    record_id: int,
    update: MaintenanceStatusUpdate,
    user=Depends(require_admin)
):
    allowed_statuses = [
        "Pending",
        "In Progress",
        "Completed"
    ]

    if update.status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid maintenance status"
        )

    try:
        update_data = {
            "status": update.status
        }

        if update.status == "Completed":
            update_data["completion_date"] = date.today().isoformat()
        else:
            update_data["completion_date"] = None

        response = supabase.table("maintenance_records").update(
            update_data
        ).eq("id", record_id).execute()

        if not response.data:
            raise HTTPException(
                status_code=404,
                detail="Maintenance record not found"
            )

        return response.data

    except HTTPException:
        raise

    except Exception as error:
        print("Maintenance update error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to update maintenance record"
        )


@app.delete("/maintenance/{record_id}")
def delete_maintenance_record(
    record_id: int,
    user=Depends(require_admin)
):
    try:
        response = supabase.table("maintenance_records").delete().eq(
            "id", record_id
        ).execute()

        if not response.data:
            raise HTTPException(
                status_code=404,
                detail="Maintenance record not found"
            )

        return {
            "message": "Maintenance record deleted successfully"
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Maintenance deletion error:", error)
        raise HTTPException(
            status_code=500,
            detail="Unable to delete maintenance record"
        )
