"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { Shop } from "@/lib/types";

const shopCategories = [
  "Grocery Store",
  "Super Shop",
  "Organic Grocery",
  "Fruits & Vegetables",
  "Meat & Fish",
  "Dairy Products",
  "General Store",
  "Other",
];

export default function RegisterShopPage() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [submittedShop, setSubmittedShop] = useState<Shop | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [identityFile, setIdentityFile] = useState<File | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const licenseInputRef = useRef<HTMLInputElement>(null);
  const identityInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (logoPreview && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(logoPreview);
      if (coverPreview && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(coverPreview);
    };
  }, [logoPreview, coverPreview]);

  function selectImage(
    file: File | undefined,
    setFile: (file: File | null) => void,
    preview: string,
    setPreview: (preview: string) => void,
    inputRef: { current: HTMLInputElement | null },
  ) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Shop images must be JPEG, PNG, or WebP.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Shop images must be 2 MB or smaller.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (preview && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(preview);
    setFile(file);
    setPreview(
      typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : "",
    );
    setError("");
  }

  function selectDocument(
    file: File | undefined,
    setFile: (file: File | null) => void,
    inputRef: { current: HTMLInputElement | null },
  ) {
    if (!file) return;
    if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
      setError("Verification documents must be PDF, JPEG, or PNG.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Verification documents must be 10 MB or smaller.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setFile(file);
    setError("");
  }

  function removeImage(
    inputRef: { current: HTMLInputElement | null },
    setFile: (file: File | null) => void,
    preview: string,
    setPreview: (preview: string) => void,
  ) {
    if (preview && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(preview);
    setFile(null);
    setPreview("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function removeDocument(
    inputRef: { current: HTMLInputElement | null },
    setFile: (file: File | null) => void,
  ) {
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    const businessCategory = String(form.get("businessCategory") ?? "").trim();
    const address = String(form.get("address") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    const country = String(form.get("country") ?? "").trim();
    const division = String(form.get("division") ?? "").trim();
    const district = String(form.get("district") ?? "").trim();
    const area = String(form.get("area") ?? "").trim();

    if (name.length < 3) return setError("Shop name must contain at least 3 characters.");
    if (description.length < 10) return setError("Shop description must contain at least 10 characters.");
    if (!businessCategory) return setError("Shop category is required.");
    if (phone.length < 5) return setError("A valid shop phone number is required.");
    if (address.length < 5) return setError("Address must contain at least 5 characters.");
    if (!country || !division || !district || !area) {
      return setError("Country, division/state, district/city, and area are required.");
    }
    if (form.get("termsAccepted") !== "on") {
      return setError("You must confirm that the application information is accurate.");
    }

    form.set("operatingDays", JSON.stringify(form.getAll("operatingDays")));
    form.set("termsAccepted", "true");
    form.set("pickupAvailable", form.get("pickupAvailable") === "on" ? "true" : "false");

    setPending(true);
    try {
      const result = await apiRequest<{ shop: Shop }>("/shops", {
        method: "POST",
        body: form,
      });
      notify.success("Shop application submitted.");
      setSubmittedShop(result.shop);
    } catch (requestError) {
      notify.error(requestError, "Shop registration failed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <DashboardShell role="CUSTOMER" title="Register your shop">
      <Card className="p-5 sm:p-7 lg:p-8">
        {submittedShop ? (
          <div role="status" className="max-w-3xl rounded-xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Application PENDING</p>
            <h2 className="mt-2 text-xl font-bold text-slate-950">{submittedShop.name}</h2>
            <p className="mt-2 text-sm text-slate-700">
              Application reference: <span className="font-semibold">{submittedShop.id}</span>
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Your application is submitted for admin approval. It will not be publicly available until approved.
            </p>
            <a className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-bold text-white" href="/customer/register-shop/status">
              View application status
            </a>
          </div>
        ) : (
          <>
            <div className="mb-7 border-b border-emerald-100 pb-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Shop application</p>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">Tell us about your shop</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                Submit your shop for administrator review. Approval is required before the shop is publicly available or you can access the owner dashboard.
              </p>
            </div>
            {error && <div className="mb-5"><ErrorState message={error} /></div>}
            <form className="grid max-w-5xl gap-6" onSubmit={submit} noValidate>
              <section className="grid gap-5 sm:grid-cols-2">
                <h3 className="text-base font-bold text-slate-950 sm:col-span-2">Basic information</h3>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="shop-name">
                  <span>Shop name</span>
                  <Input id="shop-name" name="name" minLength={3} maxLength={100} required disabled={pending} />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="shop-category">
                  <span>Shop category</span>
                  <select id="shop-category" name="businessCategory" required disabled={pending} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm">
                    <option value="">Select category</option>
                    {shopCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2" htmlFor="shop-description">
                  <span>Shop description</span>
                  <textarea id="shop-description" name="description" maxLength={1000} required disabled={pending} className="min-h-28 resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="shop-logo">
                  <span>Shop logo <span className="font-normal text-slate-500">(optional)</span></span>
                  <Input
                    ref={logoInputRef}
                    id="shop-logo"
                    name="logo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={pending}
                    onChange={(event) => selectImage(event.target.files?.[0], setLogoFile, logoPreview, setLogoPreview, logoInputRef)}
                  />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="shop-cover">
                  <span>Cover image <span className="font-normal text-slate-500">(optional)</span></span>
                  <Input
                    ref={coverInputRef}
                    id="shop-cover"
                    name="coverImage"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={pending}
                    onChange={(event) => selectImage(event.target.files?.[0], setCoverFile, coverPreview, setCoverPreview, coverInputRef)}
                  />
                </label>
                {logoFile && (
                  <div className="relative h-28 w-28 overflow-hidden rounded-full border-4 border-white bg-slate-100 shadow">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logoPreview} alt="Selected shop logo preview" className="h-full w-full object-cover" />
                    <button type="button" aria-label="Remove selected shop logo" className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-slate-950 text-white" onClick={() => removeImage(logoInputRef, setLogoFile, logoPreview, setLogoPreview)}>X</button>
                  </div>
                )}
                {coverFile && (
                  <div className="relative sm:col-span-2">
                    <div className="relative h-48 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={coverPreview} alt="Selected shop cover preview" className="h-full w-full object-cover" />
                    </div>
                    <button type="button" aria-label="Remove selected cover image" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-slate-950 text-white" onClick={() => removeImage(coverInputRef, setCoverFile, coverPreview, setCoverPreview)}>X</button>
                  </div>
                )}
              </section>

              <section className="grid gap-5 sm:grid-cols-2">
                <h3 className="text-base font-bold text-slate-950 sm:col-span-2">Contact and location</h3>
                {[
                  ["shop-phone", "phone", "Shop phone", "tel", "required"],
                  ["shop-email", "email", "Shop email", "email", "optional"],
                  ["shop-alternative-phone", "alternativePhone", "Alternative phone", "tel", "optional"],
                  ["shop-website", "website", "Website", "url", "optional"],
                  ["shop-country", "country", "Country", "text", "required"],
                  ["shop-division", "division", "Division / state", "text", "required"],
                  ["shop-district", "district", "District / city", "text", "required"],
                  ["shop-area", "area", "Area / locality", "text", "required"],
                  ["shop-postal", "postalCode", "Postal code", "text", "optional"],
                ].map(([id, name, label, type, requirement]) => (
                  <label key={id} className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor={id}>
                    <span>{label} {requirement === "optional" && <span className="font-normal text-slate-500">(optional)</span>}</span>
                    <Input id={id} name={name} type={type} required={requirement === "required"} disabled={pending} />
                  </label>
                ))}
                <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2" htmlFor="shop-address">
                  <span>Full street address</span>
                  <Input id="shop-address" name="address" minLength={5} maxLength={300} required disabled={pending} />
                </label>
              </section>

              <section className="grid gap-5 sm:grid-cols-2">
                <h3 className="text-base font-bold text-slate-950 sm:col-span-2">Business and operations</h3>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="business-registration">
                  <span>Business registration number <span className="font-normal text-slate-500">(optional)</span></span>
                  <Input id="business-registration" name="businessRegistrationNumber" maxLength={100} disabled={pending} />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="opening-time">
                  <span>Opening time <span className="font-normal text-slate-500">(optional)</span></span>
                  <Input id="opening-time" name="openingTime" type="time" disabled={pending} />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="closing-time">
                  <span>Closing time <span className="font-normal text-slate-500">(optional)</span></span>
                  <Input id="closing-time" name="closingTime" type="time" disabled={pending} />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="business-license">
                  <span>Business license <span className="font-normal text-slate-500">(optional PDF/JPG/PNG)</span></span>
                  <Input
                    ref={licenseInputRef}
                    id="business-license"
                    name="businessLicense"
                    type="file"
                    accept=".pdf,image/jpeg,image/png"
                    disabled={pending}
                    onChange={(event) => selectDocument(event.target.files?.[0], setLicenseFile, licenseInputRef)}
                  />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="identity-document">
                  <span>Identity/verification document <span className="font-normal text-slate-500">(optional)</span></span>
                  <Input
                    ref={identityInputRef}
                    id="identity-document"
                    name="identityDocument"
                    type="file"
                    accept=".pdf,image/jpeg,image/png"
                    disabled={pending}
                    onChange={(event) => selectDocument(event.target.files?.[0], setIdentityFile, identityInputRef)}
                  />
                </label>
                {licenseFile && (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-100 text-xs font-black text-emerald-800">PDF/IMG</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{licenseFile.name}</p>
                      <p className="text-xs text-slate-500">{licenseFile.type || "Unknown type"} · {(licenseFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <button type="button" aria-label="Remove selected business license" className="grid h-9 w-9 place-items-center rounded-full border border-slate-300 text-slate-700" onClick={() => removeDocument(licenseInputRef, setLicenseFile)}>X</button>
                  </div>
                )}
                {identityFile && (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <span className="grid h-10 w-10 place-items-center rounded-lg bg-violet-100 text-xs font-black text-violet-800">PDF/IMG</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{identityFile.name}</p>
                      <p className="text-xs text-slate-500">{identityFile.type || "Unknown type"} · {(identityFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <button type="button" aria-label="Remove selected identity document" className="grid h-9 w-9 place-items-center rounded-full border border-slate-300 text-slate-700" onClick={() => removeDocument(identityInputRef, setIdentityFile)}>X</button>
                  </div>
                )}
                <fieldset className="grid gap-2 text-sm font-semibold text-slate-700">
                  <legend>Operating days</legend>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map((day) => (
                      <label key={day} className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 font-normal">
                        <input type="checkbox" name="operatingDays" value={day} disabled={pending} />
                        {day}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700">
                  <input type="checkbox" name="pickupAvailable" defaultChecked disabled={pending} />
                  Pickup available
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2" htmlFor="additional-notes">
                  <span>Additional notes <span className="font-normal text-slate-500">(optional)</span></span>
                  <textarea id="additional-notes" name="additionalNotes" maxLength={1000} disabled={pending} className="min-h-24 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </label>
              </section>

              <label className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-sm text-slate-700">
                <input type="checkbox" name="termsAccepted" className="mt-1" disabled={pending} />
                <span>I confirm that the information provided is accurate and that I am authorized to register this shop.</span>
              </label>
              <div>
                <Button className="w-full sm:w-auto" type="submit" disabled={pending}>
                  {pending ? "Submitting…" : "Submit for approval"}
                </Button>
              </div>
            </form>
          </>
        )}
      </Card>
    </DashboardShell>
  );
}
