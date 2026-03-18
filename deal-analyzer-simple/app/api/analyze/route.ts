import { NextRequest, NextResponse } from "next/server";
import { deriveLowARV, calcDefaultRepairs } from "@/lib/analyzer";

const RC = "https://api.rentcast.io/v1";

export async function POST(req: NextRequest) {
  try {
    const { address, apiKey } = await req.json();
    if (!address?.trim()) return NextResponse.json({ error: "Address is required." }, { status: 400 });
    if (!apiKey?.trim())  return NextResponse.json({ error: "RentCast API key is required." }, { status: 400 });

    const h   = { "X-Api-Key": apiKey, Accept: "application/json" };
    const enc = encodeURIComponent(address.trim());

    // 1) Property details
    const pRes  = await fetch(`${RC}/properties?address=${enc}&limit=1`, { headers: h });
    if (!pRes.ok) {
      if (pRes.status === 401) return NextResponse.json({ error: "Invalid RentCast API key. Check and try again." }, { status: 401 });
      throw new Error(`Property lookup failed (${pRes.status}).`);
    }
    const pJson = await pRes.json();
    const prop  = Array.isArray(pJson) ? pJson[0] : pJson?.properties?.[0] ?? pJson;
    if (!prop)  return NextResponse.json({ error: "Property not found. Try a more specific address." }, { status: 404 });

    const sqft      = prop.squareFootage || prop.livingArea || null;
    const beds      = prop.bedrooms ?? null;
    const baths     = prop.bathrooms ?? null;
    const yearBuilt = prop.yearBuilt ?? null;
    const propType  = prop.propertyType ?? "Single Family";
    const lat       = prop.latitude ?? null;
    const lon       = prop.longitude ?? null;

    // 2) AVM
    const aRes  = await fetch(`${RC}/avm/value?address=${enc}`, { headers: h });
    const aJson = aRes.ok ? await aRes.json() : {};

    // 3) Comps — 90 days, same beds, ±20% sqft, ±5yr built
    const cP = new URLSearchParams({ address: address.trim(), status: "sold", daysOld: "90", limit: "20" });
    if (beds) cP.append("bedrooms", String(beds));
    const cRes  = await fetch(`${RC}/properties/sale/comps?${cP}`, { headers: h });
    const cJson = cRes.ok ? await cRes.json() : [];
    const raw   = Array.isArray(cJson) ? cJson : cJson?.properties ?? [];

    const filtered = raw.filter((c: any) => {
      const csf = c.squareFootage ?? c.livingArea;
      const cyr = c.yearBuilt;
      return (
        (!sqft || !csf || (csf >= sqft * 0.8 && csf <= sqft * 1.2)) &&
        (!yearBuilt || !cyr || Math.abs(cyr - yearBuilt) <= 5)
      );
    });

    const comps = filtered.slice(0, 8).map((c: any) => {
      const csf   = c.squareFootage ?? c.livingArea ?? null;
      const price = c.lastSalePrice ?? c.price ?? null;
      return {
        address:   c.formattedAddress ?? c.address ?? "—",
        soldDate:  c.lastSaleDate ?? c.soldDate ?? null,
        beds:      c.bedrooms ?? null,
        baths:     c.bathrooms ?? null,
        sqft:      csf,
        yearBuilt: c.yearBuilt ?? null,
        price,
        ppsf:      price && csf ? Math.round(price / csf) : null,
        distance:  c.distance ?? null,
        lat:       c.latitude ?? null,
        lon:       c.longitude ?? null,
      };
    });

    const prices = comps.map((c: any) => c.price).filter(Boolean);
    const arv    = deriveLowARV(prices) ??
                   (aJson.priceLow ? Math.round(aJson.priceLow) : null) ??
                   (aJson.price    ? Math.round(aJson.price * 0.95) : null);

    const sf      = sqft || 1500;
    const repairs = calcDefaultRepairs(sf, 1.0); // market mult applied client-side

    return NextResponse.json({
      prop:       { address: address.trim(), sqft, beds, baths, yearBuilt, propType },
      propCoords: lat && lon ? { lat, lon } : null,
      avm:        { value: aJson.price ?? aJson.value ?? null, low: aJson.priceLow ?? null, high: aJson.priceHigh ?? null },
      comps,
      arv,
      repairs,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Analysis failed. Please try again." }, { status: 500 });
  }
}
