
import { createClient } from
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// Supabase project details
const SUPABASE_URL = "https://lnktuebfsmvgfdcuczwt.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_zkD--ggipW8d4CdRPXPZZw_ivcvLWHo";

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

// Login
export async function loginUser(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (error) throw new Error(error.message);
    return data;
}

// Logout
export async function logoutUser() {
    const { error } = await supabase.auth.signOut();

    if (error) throw new Error(error.message);
}

// Get current session
export async function getUserSession() {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw new Error(error.message);
    return data.session;
}

// Get access token
export async function getAccessToken() {
    const session = await getUserSession();
    return session ? session.access_token : null;
}

// Listen for authentication changes
export function listenToAuthChanges(callback) {
    return supabase.auth.onAuthStateChange(callback);
}
