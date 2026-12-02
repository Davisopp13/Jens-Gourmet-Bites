import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPublishedContent } from "@/lib/website-content-server";
import FlyerMaker from "@/components/admin/flyer/FlyerMaker";

export const metadata = { title: "Make a flyer · Jen's Gourmet Bites Admin" };

export default async function AdminFlyerPage() {
  const supabase = await createClient();

  // Check auth
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  // Only cookies currently showing on the website. This page never changes products or content.
  const [{ data: products, error }, content] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, description, price_cents, batch_size, has_pecan_option, available_frozen, available_baked, is_featured, image_url",
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    getPublishedContent(),
  ]);

  if (error) {
    console.error("Error fetching products for flyer:", error);
  }

  // Jen bakes in Georgia, so the holiday look follows her calendar.
  const month =
    Number(new Intl.DateTimeFormat("en-US", { month: "numeric", timeZone: "America/New_York" }).format(new Date())) - 1;

  return (
    <FlyerMaker
      products={products ?? []}
      month={month}
      contact={{
        publicEmail: content.publicEmail,
        serviceArea: content.serviceArea,
        orderInstructions: content.orderInstructions,
        fulfillmentInfo: content.fulfillmentInfo,
      }}
    />
  );
}
