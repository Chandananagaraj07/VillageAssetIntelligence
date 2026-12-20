
from pydantic import BaseModel
from typing import Optional
from datetime import date


class Asset(BaseModel):
    asset_name: str
    category: str
    village_name: str
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    status: str = "Active"
    description: Optional[str] = None


class MaintenanceRecord(BaseModel):
    asset_id: int
    issue: str
    description: Optional[str] = None
    reported_date: Optional[date] = None
    target_date: Optional[date] = None
    completion_date: Optional[date] = None
    status: str = "Pending"


class MaintenanceStatusUpdate(BaseModel):
    status: str
