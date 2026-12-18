"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { opt, str, toFormState } from "@/lib/form-utils";
import { deleteAddress, saveAddress, setDefaultAddress, setNewsletterSubscription, updateProfile } from "@/server/account";
import { changePassword, resendVerificationEmail, requireUser } from "@/server/auth";
import { cancelMyOrder, retryPayment } from "@/server/orders";
import { closeMyTicket, createTicket, replyToMyTicket } from "@/server/support";

/* Las acciones solo leen el formulario y llaman al backend, que valida y comprueba la sesión. */

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const documentType = str(formData, "documentType") as "cedula" | "ruc" | "pasaporte" | "consumidor_final";
  const result = await updateProfile({
    name: str(formData, "name"),
    phone: str(formData, "phone"),
    documentType: documentType || null,
    documentNumber: str(formData, "documentNumber"),
  });
  if (result.ok) refresh();
  return toFormState(result, formData, "Datos guardados.");
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await changePassword({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("password") ?? ""),
  });
  return result.ok ? { ok: true, message: "Contraseña actualizada. Cerramos tus otras sesiones." } : { ok: false, message: result.error };
}

export async function resendMyVerificationAction(): Promise<void> {
  const user = await requireUser();
  await resendVerificationEmail(user.email);
  redirect("/cuenta?verificacion=enviada");
}

function addressFrom(formData: FormData) {
  return {
    label: str(formData, "label") || "Casa",
    recipientName: str(formData, "recipientName"),
    phone: str(formData, "phone"),
    province: str(formData, "province") as never,
    city: str(formData, "city"),
    parish: opt(formData, "parish"),
    line1: str(formData, "line1"),
    line2: opt(formData, "line2"),
    reference: opt(formData, "reference"),
    isDefault: formData.get("isDefault") === "1",
  };
}

export async function saveAddressAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await saveAddress(opt(formData, "id") ?? null, addressFrom(formData));
  if (!result.ok) return toFormState(result, formData);
  redirect("/cuenta/direcciones?guardada=1");
}

export async function deleteAddressAction(formData: FormData): Promise<void> {
  await deleteAddress(str(formData, "id"));
  refresh();
}

export async function setDefaultAddressAction(formData: FormData): Promise<void> {
  await setDefaultAddress(str(formData, "id"));
  refresh();
}

export async function cancelOrderAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await cancelMyOrder(Number(str(formData, "number")), opt(formData, "reason"));
  if (result.ok) refresh();
  return toFormState(result, formData, "Pedido cancelado. Si ya pagaste, te devolveremos el dinero.");
}

export async function retryPaymentAction(formData: FormData): Promise<void> {
  const number = Number(str(formData, "number"));
  const result = await retryPayment(number);
  redirect(result.ok ? result.url : `/cuenta/pedidos/${number}?pago=error`);
}

export async function createTicketAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const orderNumber = str(formData, "orderNumber");
  const result = await createTicket({
    subject: str(formData, "subject"),
    message: str(formData, "message"),
    category: (str(formData, "category") || "other") as never,
    orderNumber: orderNumber ? Number(orderNumber) : undefined,
  });
  if (!result.ok) return toFormState(result, formData);
  redirect(`/cuenta/soporte/${result.data.number}?nuevo=1`);
}

export async function replyMyTicketAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await replyToMyTicket(Number(str(formData, "ticketId")), str(formData, "message"));
  if (result.ok) refresh();
  return toFormState(result, formData, "Mensaje enviado.");
}

export async function closeMyTicketAction(formData: FormData): Promise<void> {
  await closeMyTicket(Number(str(formData, "number")));
  refresh();
}

export async function newsletterAction(formData: FormData): Promise<void> {
  await setNewsletterSubscription(str(formData, "subscribe") === "1");
  refresh();
}
