"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/status";
import { Input } from "@/components/ui/input";
import { useMemo, useState } from "react";
import Image from "next/image";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

export function CustomerShops() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const shops = useQuery({
    queryKey: ["shops"],
    queryFn: () => apiRequest<{ shops: Shop[] }>("/shops"),
  });

  const categories = useMemo(
    () =>
      [...new Set(
        (shops.data?.shops ?? [])
          .map((shop) => shop.businessCategory)
          .filter((value): value is string => Boolean(value)),
      )].sort(),
    [shops.data?.shops],
  );

  const visibleShops = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return (shops.data?.shops ?? []).filter((shop) => {
      if (category && shop.businessCategory !== category) return false;
      if (!normalized) return true;
      return `${shop.name} ${shop.description ?? ""} ${shop.businessCategory ?? ""} ${shop.area ?? ""} ${shop.district ?? ""} ${shop.address}`
        .toLocaleLowerCase()
        .includes(normalized);
    });
  }, [category, search, shops.data?.shops]);

  return (
    <>
      {shops.isLoading && (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading shops">
          {[1, 2, 3].map((item) => (
            <Card key={item} className="overflow-hidden p-0">
              <div className="h-40 animate-pulse bg-slate-200" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-2/3 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                <div className="h-10 w-32 animate-pulse rounded bg-slate-200" />
              </div>
            </Card>
          ))}
        </div>
      )}
      {shops.isError && (
        <ErrorState message="Could not load shops." />
      )}
      {shops.data?.shops.length === 0 && (
        <p className="text-sm text-slate-600">
          No approved shops are available.
        </p>
      )}
      {shops.data && shops.data.shops.length > 0 && (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <label className="text-sm font-semibold text-slate-700">
              Search shops
              <Input
                className="mt-2"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, description, area or district"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Category
              <select
                className="mt-2 min-h-11 w-full rounded-xl border border-emerald-200 bg-white px-3"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>
          {visibleShops.length === 0 ? (
            <p className="text-sm text-slate-600">No shops match your search and category.</p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {visibleShops.map((shop) => {
                const location = [shop.area, shop.district, shop.country].filter(Boolean).join(", ");
                return (
                  <Card key={shop.id} className="overflow-hidden p-0">
                    <div className="relative h-40 bg-gradient-to-br from-emerald-100 to-teal-50">
                      {shop.coverImageUrl ? (
                        <Image
                          src={shop.coverImageUrl}
                          alt={`${shop.name} cover`}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-3xl font-black text-emerald-300" aria-label={`No cover image for ${shop.name}`}>
                          {shop.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      {shop.logoUrl ? (
                        <Image
                          src={shop.logoUrl}
                          alt={`${shop.name} logo`}
                          width={72}
                          height={72}
                          unoptimized
                          className="absolute -bottom-8 left-5 h-[72px] w-[72px] rounded-2xl border-4 border-white bg-white object-cover shadow-md"
                        />
                      ) : (
                        <div className="absolute -bottom-8 left-5 grid h-[72px] w-[72px] place-items-center rounded-2xl border-4 border-white bg-emerald-700 text-xl font-black text-white shadow-md">
                          {shop.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="px-5 pb-5 pt-11">
                      {shop.businessCategory && (
                        <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">{shop.businessCategory}</p>
                      )}
                      <h2 className="mt-1 text-lg font-bold text-slate-950">{shop.name}</h2>
                      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600">
                        {shop.description || "Approved grocery shop"}
                      </p>
                      <p className="mt-3 text-sm text-slate-600">{location || shop.address}</p>
                      {shop.phone && <p className="mt-1 text-sm text-slate-600">{shop.phone}</p>}
                      <div className="mt-4 flex items-center justify-between gap-3">
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                          {shop.pickupAvailable === false ? "Pickup unavailable" : "Available"}
                        </span>
                        <Link
                          href={`/customer/shops/${shop.id}`}
                          className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                        >
                          Browse catalogue
                        </Link>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}
