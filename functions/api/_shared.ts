import { createClient } from "@supabase/supabase-js";

// Configuration mapping for target community apps
export const appConfigs: Record<string, { urlVar: string; keyVar: string; defaultUrl: string }> = {
  pashalom: {
    urlVar: "SUPABASE_URL_PASHALOM",
    keyVar: "SUPABASE_SERVICE_KEY_PASHALOM",
    defaultUrl: "https://pa-shalom.pages.dev"
  },
  poshalom: {
    urlVar: "SUPABASE_URL_POSHALOM",
    keyVar: "SUPABASE_SERVICE_KEY_POSHALOM",
    defaultUrl: "https://poshalom.pages.dev"
  },
  wopsh: {
    urlVar: "SUPABASE_URL_WOPSH",
    keyVar: "SUPABASE_SERVICE_KEY_WOPSH",
    defaultUrl: "https://wopsh.pages.dev"
  },
  gestopro: {
    urlVar: "SUPABASE_URL_GESTOPRO",
    keyVar: "SUPABASE_SERVICE_KEY_GESTOPRO",
    defaultUrl: "https://gest-opro.pages.dev"
  },
  evansh: {
    urlVar: "SUPABASE_URL_EVANSH",
    keyVar: "SUPABASE_SERVICE_KEY_EVANSH",
    defaultUrl: "https://evansh.pages.dev"
  },
  adoracaoshalom: {
    urlVar: "SUPABASE_URL_ADORACOOSHALOM",
    keyVar: "SUPABASE_SERVICE_KEY_ADORACOOSHALOM",
    defaultUrl: "https://adora-o-shalom.pages.dev"
  },
  benfeitorpaz: {
    urlVar: "SUPABASE_URL_BENFEITORPAZ",
    keyVar: "SUPABASE_SERVICE_KEY_BENFEITORPAZ",
    defaultUrl: "https://benfeitor-da-paz.pages.dev"
  },
  inventariosh: {
    urlVar: "SUPABASE_URL_INVENTARIOSH",
    keyVar: "SUPABASE_SERVICE_KEY_INVENTARIOSH",
    defaultUrl: "https://invent-rio-sh.pages.dev"
  }
};

// Helper to get the main Portal Supabase Client
export function getPortalClient(env: any) {
  const url = env.VITE_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Configurações do Supabase do Portal (VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY ou VITE_SUPABASE_ANON_KEY) ausentes no ambiente.");
  }
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

// Helper to verify user JWT token and extract email
export async function verifyUserToken(env: any, token: string): Promise<string | null> {
  try {
    const portalClient = getPortalClient(env);
    const { data: { user }, error } = await portalClient.auth.getUser(token);
    if (error || !user) return null;
    return user.email || null;
  } catch (err) {
    console.error("Erro ao verificar token do usuário:", err);
    return null;
  }
}

// Helper to extract verified email from standard Request headers (Authorization or X-Mock-Email for simulation)
export async function getUserEmailFromRequest(env: any, request: Request): Promise<string | null> {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    return await verifyUserToken(env, token);
  }
  
  return null;
}

// Helper to verify if an email is authorized for a specific app
export async function isUserAuthorizedForApp(env: any, email: string, appId: string): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.toLowerCase().trim();
  
  // barbosma1@gmail.com is the universal admin
  if (normalizedEmail === "barbosma1@gmail.com") {
    return true;
  }
  
  try {
    const portalClient = getPortalClient(env);

    // 1) Nível de acesso pela função cadastrada na base do Portal
    const { data: apps, error: erroApps } = await portalClient.rpc("portal_apps_do_email", { p_email: normalizedEmail });
    if (erroApps) console.error("Erro ao consultar o nível de acesso:", erroApps.message);
    if (Array.isArray(apps) && apps.includes(appId)) return true;

    // 2) Liberação individual feita pelo administrador no Painel Admin
    const { data, error } = await portalClient
      .from("app_authorizations")
      .select("id")
      .eq("email", normalizedEmail)
      .eq("app_id", appId);
    if (error) {
      console.error("Erro ao ler app_authorizations:", error.message);
      return false; // na dúvida, nega
    }
    return !!data && data.length > 0;
  } catch (err) {
    console.error("Erro ao verificar autorização:", err);
    return false;
  }
}

// Helper to verify if an email is an administrator of the Portal
export async function isAdminEmail(env: any, email: string): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.toLowerCase().trim();
  
  if (normalizedEmail === "visitante.shalom@comunidadeshalom.org.br") {
    return false;
  }
  
  try {
    const portalClient = getPortalClient(env);
    const { data, error } = await portalClient
      .from("portal_admins")
      .select("id")
      .eq("email", normalizedEmail);
      
    if (error) {
      console.warn(`[Supabase Fallback] Erro ao ler tabela portal_admins:`, error.message);
      return normalizedEmail === "barbosma1@gmail.com";
    }
    
    return data && data.length > 0;
  } catch (err) {
    console.error("Erro ao verificar admin:", err);
    return normalizedEmail === "barbosma1@gmail.com";
  }
}

// JSON Helper Response for Pages Functions
export function jsonResponse(data: any, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-mock-email",
      ...headers
    }
  });
}

// Standard options preflight handler
export const handleOptions = () => {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-mock-email"
    }
  });
};
