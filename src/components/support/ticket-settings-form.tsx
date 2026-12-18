"use client";

import { useActionState } from "react";
import type { FormAction } from "@/lib/form-state";
import { TICKET_PRIORITY, TICKET_STATUS } from "@/lib/labels";
import { FormMessage, SelectField, SubmitButton } from "../forms/fields";

export function TicketSettingsForm({
  action,
  ticketId,
  status,
  priority,
  assignedTo,
  staff,
}: {
  action: FormAction;
  ticketId: string;
  status: string;
  priority: string;
  assignedTo: string;
  staff: { id: string; name: string }[];
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={ticketId} />
      <FormMessage state={state} />
      <SelectField label="Estado" name="status" options={Object.entries(TICKET_STATUS).map(([value, v]) => ({ value, label: v.label }))} defaultValue={status} />
      <SelectField label="Prioridad" name="priority" options={Object.entries(TICKET_PRIORITY).map(([value, v]) => ({ value, label: v.label }))} defaultValue={priority} />
      <SelectField
        label="Asignada a"
        name="assignedTo"
        options={[{ value: "", label: "Sin asignar" }, ...staff.map((u) => ({ value: u.id, label: u.name }))]}
        defaultValue={assignedTo}
      />
      <SubmitButton variant="secondary" className="w-full">
        Guardar
      </SubmitButton>
    </form>
  );
}
