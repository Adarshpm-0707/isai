import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

let cachedSrToken = "";
let cachedSrExpiresAt = 0;

const rateMap = new Map<string, { count: number; resetAt: number }>();
function checkRate(ip: string, max = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now >= entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

function getCorsHeaders(req: Request): Record<string, string> {
  const allowedRaw = (Deno.env.get("ALLOWED_ORIGINS") || "").trim();
  const origin = req.headers.get("origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "X-Content-Type-Options": "nosniff",
  };
  if (allowedRaw) {
    const allowed = allowedRaw.split(",").map((s) => s.trim()).filter(Boolean);
    if (origin && allowed.includes(origin)) {
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Vary"] = "Origin";
    }
  } else if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

const OUTSIDE_KERALA_DELIVERY_MARKUP = 10;

function clampNum(val: unknown, fallback: number, min: number, max: number) {
  const n = Number(val);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!checkRate(ip, 60, 60_000)) {
    return new Response(JSON.stringify({ error: "Too many requests." }), {
      status: 429,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const deliveryPostcode = String(body?.delivery_postcode || body?.pincode || "").replace(/\D/g, "");
    if (!/^[1-9][0-9]{5}$/.test(deliveryPostcode)) {
      throw new Error("Invalid 6-digit pincode");
    }

    const isKerala = /^(67|68|69)\d{4}$/.test(deliveryPostcode);
    const weight = clampNum(body?.weight, 0.25, 0.05, 20);
    const length = clampNum(body?.length, 22, 1, 150);
    const breadth = clampNum(body?.width ?? body?.breadth, 18, 1, 150);
    const height = clampNum(body?.height, 3, 1, 150);

    const email = Deno.env.get("SHIPROCKET_EMAIL");
    const password = Deno.env.get("SHIPROCKET_PASSWORD");

    let token = "";
    if (cachedSrToken && Date.now() < cachedSrExpiresAt) {
      token = cachedSrToken;
    } else if (email && password) {
      const authRes = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const authData = await authRes.json().catch(() => ({}));
      token = authData.token || "";
      if (token) {
        cachedSrToken = token;
        cachedSrExpiresAt = Date.now() + 239 * 60 * 60 * 1000;
      }
    }

    if (token) {
      const pickupPostcode = Deno.env.get("SHIPROCKET_PICKUP_POSTCODE") || "670004";
      const params = new URLSearchParams({
        pickup_postcode: pickupPostcode,
        delivery_postcode: deliveryPostcode,
        weight: String(weight),
        length: String(length),
        breadth: String(breadth),
        height: String(height),
        cod: "0",
      });
      const url = `https://apiv2.shiprocket.in/v1/external/courier/serviceability/?${params.toString()}`;
      const sRes = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const sData = await sRes.json();
      if (sData.status === 200 && Array.isArray(sData.data?.available_courier_companies) && sData.data.available_courier_companies.length > 0) {
        const preferredName = (Deno.env.get("SHIPROCKET_COURIER_NAME") || "Ekart Logistics Surface").trim().toLowerCase();
        const preferredId = Number(Deno.env.get("SHIPROCKET_COURIER_ID") || 54);
        const eligible = sData.data.available_courier_companies.filter(
          (c: any) => c && c.blocked !== 1 && c.blocked !== true && Number(c.courier_company_id) > 0
        );
        const ekart = eligible.find((c: any) => {
          const cId = Number(c?.courier_company_id);
          const cName = String(c?.courier_name || "").trim().toLowerCase();
          const isSurface = c?.is_surface !== false && !cName.includes(" air");
          return isSurface && (cId === preferredId || cName === preferredName);
        });

        let chosen = ekart || null;
        if (!chosen && !isKerala && eligible.length > 0) {
          const recommendedId = Number(sData.data?.recommended_courier_company_id || 0);
          chosen = [...eligible].sort((a: any, b: any) => {
            const score = (c: any) => {
              const rate = Number(c.rate ?? c.freight_charge ?? 999999);
              const days = Number(c.estimated_delivery_days ?? 14);
              const rating = Number(c.rating ?? 3);
              const isRec = recommendedId > 0 && Number(c.courier_company_id) === recommendedId;
              return rate * 0.55 + days * 12 - rating * 8 - (isRec ? 15 : 0);
            };
            return score(a) - score(b);
          })[0];
        }

        if (!chosen) {
          return new Response(
            JSON.stringify({
              success: true,
              serviceable: false,
              is_kerala: isKerala,
              is_free_shipping: isKerala,
              preferred_available: false,
              preferred_courier: Deno.env.get("SHIPROCKET_COURIER_NAME") || "Ekart Logistics Surface",
              delivery_charge: isKerala ? 0 : null,
              pincode: deliveryPostcode,
              courier_name: "Ekart Logistics Surface",
              couriers: [],
              message: isKerala
                ? "Ekart Logistics Surface is currently unavailable for this Kerala PIN code."
                : "Delivery is currently unavailable for this PIN code.",
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const baseRate = Number(chosen.rate ?? chosen.freight_charge ?? 0);
        const deliveryCharge = isKerala
          ? 0
          : Number.isFinite(baseRate) && baseRate > 0
          ? Math.ceil(baseRate + OUTSIDE_KERALA_DELIVERY_MARKUP)
          : null;
        const preferredLabel = Deno.env.get("SHIPROCKET_COURIER_NAME") || "Ekart Logistics Surface";
        const selectedIsPreferred =
          Number(chosen.courier_company_id) === preferredId ||
          String(chosen.courier_name || "").trim().toLowerCase() === preferredName;
        const estDays = Number(chosen.estimated_delivery_days) || null;
        const couriers = eligible
          .map((c: any) => {
            const cId = Number(c.courier_company_id);
            const cName = String(c.courier_name || "").trim();
            const cDays = Number(c.estimated_delivery_days) || null;
            const isSurface = c.is_surface !== false && !cName.toLowerCase().includes(" air");
            return {
              id: cId,
              name: cName,
              is_surface: isSurface,
              is_preferred: isSurface && (cId === preferredId || cName.toLowerCase() === preferredName),
              is_selected: cId === Number(chosen.courier_company_id),
              estimated_days: cDays,
              etd: c.etd || (cDays ? `${cDays} days` : null),
            };
          })
          .sort((a: any, b: any) => {
            if (a.is_selected !== b.is_selected) return a.is_selected ? -1 : 1;
            if (a.is_preferred !== b.is_preferred) return a.is_preferred ? -1 : 1;
            return (a.estimated_days || 99) - (b.estimated_days || 99);
          });

        return new Response(
          JSON.stringify({
            success: true,
            serviceable: true,
            is_kerala: isKerala,
            is_free_shipping: isKerala,
            preferred_available: selectedIsPreferred,
            preferred_courier: preferredLabel,
            delivery_charge: deliveryCharge,
            pincode: deliveryPostcode,
            courier_name: chosen.courier_name,
            estimated_days: estDays,
            etd: chosen.etd || (estDays ? `${estDays} days` : "Estimated by PIN code"),
            couriers,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Never expose raw courier freight rates or fake outside-Kerala charges
    return new Response(
      JSON.stringify({
        success: false,
        serviceable: isKerala,
        is_kerala: isKerala,
        is_free_shipping: isKerala,
        delivery_charge: isKerala ? 0 : null,
        pincode: deliveryPostcode,
        courier_name: isKerala ? "Ekart Logistics Surface" : "Shiprocket Courier",
        etd: "Estimated by PIN code",
        message: "Live delivery estimator is temporarily unavailable.",
      }),
      { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
