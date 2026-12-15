"use client";
import { useSyncExternalStore } from "react";

function subscribe() {
  return () => {};
}
function queryAddress() {
  return (
    new URLSearchParams(window.location.search).get("address")?.trim() ?? ""
  );
}

export function OtherAddressNote({ example }: { example: string }) {
  const address = useSyncExternalStore(subscribe, queryAddress, () => "");
  if (!address || address === example) return null;
  return (
    <p role="alert">
      This hosted demo includes the sample wallet. Look up a different public
      address by running the app locally.
    </p>
  );
}
