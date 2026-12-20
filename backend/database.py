
import os
from dotenv import load_dotenv
from supabase import create_client

# Load environment variables
load_dotenv()

# Read values from .env
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

# Validate configuration
if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("Supabase credentials missing in backend .env")

# Create Supabase connection
supabase = create_client(
    SUPABASE_URL,
    SUPABASE_KEY
)
