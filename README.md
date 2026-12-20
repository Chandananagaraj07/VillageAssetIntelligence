# Village Asset Intelligence System (VAIS)

## Overview

The **Village Asset Intelligence System (VAIS)** is a web-based platform designed to digitally manage, monitor, and map public assets in villages.

It helps administrators maintain centralized information about village infrastructure, track asset conditions, monitor maintenance requirements, and visualize asset locations through interactive maps.

## Objectives

- Digitize village-level public asset records.
- Provide centralized asset management.
- Improve infrastructure monitoring and maintenance.
- Visualize asset locations using GIS mapping.
- Generate reports for better administrative decisions.
- Maintain accountability through audit history.

## Key Features

### 1. Admin Authentication
Secure administrator login using Supabase Authentication.

### 2. Asset Management
- Add, update, and manage village assets.
- Maintain asset name, category, village, location, and description.
- Track asset status: Active, Under Maintenance, and Inactive.

### 3. Interactive Village Map
- Display assets on an interactive map.
- View asset locations using geographical coordinates.
- Filter and explore mapped assets.
- Satellite view and Street View enhancements.

### 4. Predictive Maintenance
Rule-based maintenance estimation to identify assets that may require attention based on their recorded status and maintenance conditions.

### 5. QR Code Integration
Generate QR codes to make asset identification and access to asset information easier.

### 6. Reports and Analytics
- View asset statistics.
- Generate downloadable PDF and Excel reports.
- Analyze village infrastructure information.

### 7. Audit History
Maintain a record of administrative activities for improved transparency and accountability.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, FastAPI |
| Database | Supabase |
| Authentication | Supabase Auth |
| Mapping | Leaflet.js |
| API Communication | REST API |
| Reports | PDF and Excel |

## Project Structure

```text
VillageAssetIntelligence/
│
├── backend/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   └── requirements.txt
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   ├── auth.js
│   ├── login.js
│   ├── advanced-reports.js
│   ├── audit-history.js
│   ├── image-enhancements.js
│   ├── map-enhancements.js
│   ├── predictive-maintenance.js
│   └── qr-enhancements.js
│
├── .gitignore
├── implementation.md
└── README.md
```

## Installation and Setup

### Prerequisites

- Python 3.10 or later
- Visual Studio Code
- Git
- Supabase account

### 1. Clone the Repository

```bash
git clone https://github.com/Chandananagaraj07/VillageAssetIntelligence.git
cd VillageAssetIntelligence
```

### 2. Set Up Python Virtual Environment

```bash
cd backend
python -m venv venv
```

Activate the environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables

Create a `.env` file inside the `backend` folder.

Add your own Supabase credentials:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_key
```

Do not upload your actual `.env` file or secret keys to GitHub.

### 5. Run the Backend

From the `backend` directory:

```bash
python -m uvicorn main:app --reload
```

Backend URL:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

### 6. Run the Frontend

Open the `frontend` folder in Visual Studio Code.

Run `index.html` using the Live Server extension.

Frontend URL:

```text
http://127.0.0.1:5500
```

## Database

The application uses Supabase for database storage and authentication.

Configure the required Supabase project, tables, authentication settings, and storage bucket according to the application configuration.

## Future Enhancements

- Integration with real-time IoT sensors.
- Machine-learning-based predictive maintenance.
- Mobile application for field-level asset updates.
- Advanced geospatial analytics.
- Role-based access for multiple administrative users.
- Integration with government infrastructure databases.

## Project Purpose

VAIS aims to support digital village infrastructure management by providing a centralized, map-based platform for asset monitoring, maintenance tracking, and administrative reporting.

## Author

**Chandana N**

GitHub: [Chandananagaraj07](https://github.com/Chandananagaraj07)

## Repository

[Village Asset Intelligence System – GitHub](https://github.com/Chandananagaraj07/VillageAssetIntelligence)
