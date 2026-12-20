--------implementation_plan ----------------
Village Asset Intelligence System (VAIS)
Project Implementation Plan

-----project overview------------

Project type: Administrator-only web application
Purpose: Maintain a digital inventory of village public assets, view
their locations, record maintenance activities, and support
administrative decisions.
1. Project Objective
The Village Asset Intelligence System helps a village administrator
maintain accurate records of public infrastructure such as:
- Roads
- Streetlights
- Water tanks and borewells
- Drainage systems
- Schools and public buildings
- Community halls and other public facilities
The administrator can register assets, update their details, view them
on a map, attach photographs, track maintenance, review alerts, and
generate reports.

The system does not automatically discover damaged assets. The
administrator enters information collected through inspections,
complaints, reports, or other official sources.
2. Intended User
Village Administrator
The current version is designed for one type of user: an authorized
administrator.

The administrator can:
1. Sign in securely.
2. Register village assets.
3. Enter asset location details, including latitude and longitude.
4. View registered assets on an interactive map.
5. Upload or remove asset photographs.
6. Create and update maintenance records.
7. Review rule-based maintenance alerts.
8. View asset statistics and charts.
9. Generate PDF and Excel reports.
10. Review audit history of asset changes.
Separate villager, field-worker, and contractor accounts are outside the
current project scope.
3. Technology Stack
  Layer                   Technology              Purpose
  Frontend                HTML, CSS, JavaScript   User interface and
interactions

  Backend                 Python, FastAPI         API endpoints and
business logic

  Database                Supabase PostgreSQL     Store assets,
maintenance records,
and audit logs

  Authentication          Supabase Auth           Administrator login

  File storage            Supabase Storage        Store asset photographs

  GIS map                 Leaflet.js,             Display asset locations
OpenStreetMap           

  Charts                  Chart.js                Visualize asset
statistics

  QR codes                QRCode.js               Generate asset QR codes

  PDF reports             jsPDF                   Export reports as PDF
Excel reports           SheetJS                 Export reports as Excel
4. System Architecture
Administrator
     |
     v
Frontend (HTML, CSS, JavaScript)
     |
     | Authenticated HTTP requests
     v
Backend (Python FastAPI)
     |
     | Verify Supabase access token
     | Check administrator email
     v
Supabase
     |-- Authentication
     |-- PostgreSQL database
     |    |-- assets
     |    |-- maintenance_records
     |    |-- asset_audit_logs
     |
     |-- Storage
          |-- asset-images
The frontend sends requests to FastAPI. FastAPI verifies the user's
Supabase access token and checks that the authenticated email matches
the configured administrator email. The backend then reads or modifies
the database.
5. Implementation Phases
Phase 1 --- Project Setup
- Create separate frontend and backend folders.
- Set up the HTML, CSS, and JavaScript files.
- Create the Python virtual environment if required.
- Install FastAPI, Uvicorn, Supabase, and dotenv dependencies.
- Create a Supabase project.
- Configure environment variables in backend/.env.
- Configure CORS for the local frontend development server.
Expected result: Frontend and backend run locally and communicate
with each other.
Phase 2 --- Administrator Authentication
- Configure Supabase Auth.
- Create the authorized administrator account.
- Implement login and logout.
- Restore an existing session after page refresh.
- Send the access token with protected API requests.
- Verify administrator access in the backend.
Expected result: Only the configured administrator can use protected
application features.
Phase 3 --- Asset Management
- Create the assets database table.
- Implement asset registration.
- Store asset name, category, village, location, coordinates, status,
  and description.
- Display registered assets in a table.
- Implement asset search.
- Implement asset editing and deletion.
- Validate required fields and geographical coordinates.
Expected result: The administrator can maintain a digital asset
inventory.
Phase 4 --- Interactive GIS Map
- Integrate Leaflet.js.
- Display an OpenStreetMap base layer.
- Read saved latitude and longitude values from the asset records.
- Place a marker for each asset with valid coordinates.
- Display asset information in marker popups.
- Fit the map to the available asset markers.
- Show a helpful message when coordinates are missing or invalid.
Expected result: The administrator can understand where registered
assets are geographically located.

Coordinate entry: The administrator enters latitude and longitude
obtained from a GPS-enabled device, a map, or an official location
record. The current implementation displays saved coordinates; automatic
GPS capture and click-to-select map coordinates can be added later.
Phase 5 --- QR Code and Image Management
- Generate a unique QR code for each asset.
- Encode an asset identifier or asset details in the QR code.
- Allow the administrator to attach an asset photograph.
- Validate image format and file size in the backend.
- Upload photographs to Supabase Storage.
- Save the image URL and storage path in the asset record.
- Support image replacement and deletion.
Expected result: Each asset can have a scannable identifier and a
photograph for reference.
Phase 6 --- Maintenance Management
- Create the maintenance_records database table.
- Allow the administrator to select an asset.
- Record the reported issue, description, reported date, and target
  date.
- Display maintenance records.
- Support Pending, In Progress, and Completed statuses.
- Allow the administrator to update or delete maintenance records.
- Display maintenance statistics.
Expected result: The administrator can track maintenance work and
its progress.
Phase 7 --- Predictive Maintenance
- Define simple rules using asset status and maintenance information.
- Identify assets marked as under maintenance or inactive.
- Identify overdue or pending maintenance based on available dates.
- Display priority or attention indicators.
- Show recommendations for administrator review.
Expected result: The application highlights records that may need
attention.

Important limitation: This version uses rule-based analysis. It is
not a trained machine-learning prediction model and does not
independently detect physical damage.
Phase 8 --- Dashboard and Analytics
- Calculate total registered assets.
- Calculate active and under-maintenance assets.
- Count villages represented in the asset records.
- Display recently registered assets.
- Create category, status, and village charts using Chart.js.
Expected result: The administrator can understand the overall
condition and distribution of the recorded asset inventory.
Phase 9 --- Reports
- Display a summary of asset and maintenance information.
- Generate PDF reports.
- Generate Excel reports.
- Include relevant asset details and maintenance summaries.
- Verify that exported reports contain current data.
Expected result: The administrator can save and share administrative
reports.
Phase 10 --- Audit History
- Record asset creation, updates, and deletion.
- Record asset image uploads and deletions.
- Store the asset ID, asset name, action, previous data, new data,
  administrator email, and timestamp.
- Display audit records in a searchable and filterable table.
- Allow the administrator to inspect the previous and updated data.
Expected result: The administrator can review who performed an asset
operation and when it occurred.

Current troubleshooting item: Audit records are not appearing even
though asset creation succeeds. Verify that the backend uses the correct
Supabase secret/service-role key, that the insert operation succeeds,
and that the audit table schema and permissions are correct. Keep Row
Level Security enabled. Never expose the secret/service-role key in
frontend code or commit it to Git.
Phase 11 --- Testing and Validation
Test each module separately and then test the complete workflow.

  Test                        Expected result
  Administrator login         Dashboard opens after valid login
Invalid login               Error message is displayed
Logout                      Session ends and login screen appears
Add asset                   Asset is saved and displayed
Edit asset                  Updated information is displayed
Delete asset                Asset is removed
Map without coordinates     Helpful message is displayed
Map with coordinates        Marker appears in the correct location
QR generation               QR code is generated for the selected asset
Image upload                Image is stored and linked to the asset
Maintenance creation        Record appears in maintenance list
Maintenance status update   New status is saved
Prediction rules            Matching assets are highlighted
PDF/Excel export            Report downloads with expected data
Audit logging               A corresponding audit row is stored
Audit history               Stored events appear in the audit table
Phase 12 --- Finalization
- Check all navigation links and buttons.
- Verify form validation and error messages.
- Check the layout on different screen sizes.
- Verify authentication and backend authorization.
- Confirm that secrets are stored only in environment variables.
- Add .env to .gitignore.
- Test the application from a clean start.
- Prepare screenshots and a project demonstration.
6. Database Tables
assets
Stores the village asset inventory.

Suggested fields:
- id
- asset_name
- category
- village_name
- location
- latitude
- longitude
- status
- description
- image_url
- image_path
maintenance_records
Stores maintenance requests and progress.

Suggested fields:
- id
- asset_id
- issue
- description
- reported_date
- target_date
- status
- completion_date
asset_audit_logs
Stores the history of asset-related operations.

Suggested fields:
- id
- asset_id (nullable if an asset may later be deleted)
- asset_name
- action
- old_data (JSON/JSONB)
- new_data (JSON/JSONB)
- performed_by
- performed_at
Use a deletion strategy that preserves audit history. Avoid a cascading
foreign key that deletes audit rows when an asset is deleted.
7. Current Project Status
Based on the implementation and tests reported so far:
  Module                              Status
  Administrator login                 Implemented

  Asset CRUD                          Implemented

  Interactive GIS map                 Implemented and tested

  QR code generation                  Implemented

  Asset image upload                  Implemented

  Maintenance management              Implemented

  Rule-based predictive maintenance   Implemented

  Dashboard and analytics             Implemented

  PDF and Excel reports               Implemented

  Audit history                       Implemented, but insert/display
issue needs debugging

  Logout button visibility            Needs UI verification/fix
Final end-to-end testing            Pending
8. Local Development Commands
Run the backend in one terminal:
cd "C:\Users\chandana N\OneDrive\Desktop\VillageAssetIntelligence\backend"
python -m uvicorn main:app --reload
Backend API documentation:
http://127.0.0.1:8000/docs
Run the frontend in a second terminal:
cd "C:\Users\chandana N\OneDrive\Desktop\VillageAssetIntelligence\frontend"
python -m http.server 5500 --bind 127.0.0.1
Open the frontend:
http://127.0.0.1:5500/index.html
Keep both terminals running while testing the application.
9. Security Checklist
- Keep the Supabase secret/service-role key only in the backend
  .env.
- Use the publishable key in frontend authentication code.
- Never commit .env to GitHub.
- Keep Row Level Security enabled.
- Verify the administrator identity on protected backend endpoints.
- Validate uploaded file types and sizes on the backend.
- Do not trust user-supplied asset IDs or data without validation.
- Preserve audit history when assets are deleted.
- Do not expose secret keys in logs, screenshots, or source code.
10. Future Enhancements
These are possible future improvements and are not claims about current
functionality:
1. Capture coordinates using the administrator's device GPS.
2. Allow the administrator to click the map to select an asset
   location.
3. Add map filters by category, village, and status.
4. Add maintenance reminders and notifications.
5. Add role-based access for field officers if the project scope
   expands.
6. Add offline data entry and synchronization.
7. Integrate verified inspection data with a trained predictive model.
8. Add historical asset-condition trends.
9. Add a dashboard showing assets requiring urgent attention.
11. Expected Final Outcome
The completed Village Asset Intelligence System will provide a
centralized administrative platform for registering village public
assets, viewing their geographical locations, maintaining photographs
and QR identifiers, tracking maintenance, identifying records that need
attention, generating reports, and reviewing asset activity history.

The system is intended to improve record keeping, visibility,
maintenance planning, and administrative decision-making. Its
recommendations depend on the accuracy and completeness of the
information entered by the administrator.