"use client";

import { useParams } from "next/navigation";
import DestinationEditor from "../DestinationEditor";

export default function EditDestinationPage() {
  const { id } = useParams<{ id: string }>();
  return <DestinationEditor id={id} />;
}
