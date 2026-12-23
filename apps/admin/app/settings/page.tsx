import { redirect } from "next/navigation";

/**
 * Admin accounts are the one setting this panel really controls. The old "Genel" form and
 * "Feature Flags" saved values nothing reads (a maintenance switch included), so they are gone;
 * the commission rate lives under Finans.
 */
export default function SettingsPage() {
  redirect("/settings/admins");
}
