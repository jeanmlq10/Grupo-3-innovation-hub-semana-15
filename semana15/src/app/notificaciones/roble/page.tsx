"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { RobleReadError } from "@/components/RobleReadError";
import type { MyRobleNotification } from "@/lib/roble/my-activity";
import { notificationCategory, notificationCategoryLabels, notificationHref, type NotificationCategory } from "@/lib/roble/notification-view";

function typeLabel(value: string): string {
  const labels: Record<string, string> = {
    new_request: "Solicitud recibida", task_application: "Postulación a tarea",
    request_accepted: "Solicitud aceptada", request_rejected: "Solicitud rechazada",
    task_application_accepted: "Postulación aceptada", task_application_rejected: "Postulación rechazada",
    new_comment: "Comentario", task_completed: "Tarea completada", new_message: "Mensaje", member_joined: "Nuevo miembro",
  };
  return labels[value] ?? "Aviso";
}

function dateLabel(value: string): string {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? date.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" }) : "";
}

export default function RobleNotificationsPage() {
  const [notifications, setNotifications] = useState<MyRobleNotification[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [errorStatus, setErrorStatus] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [category, setCategory] = useState<NotificationCategory | "all">("all");
  const [muted, setMuted] = useState<string[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/activity/notifications", { credentials: "same-origin", cache: "no-store" }),
      fetch("/api/profile/me", { credentials: "same-origin", cache: "no-store" }).catch(() => null),
    ]).then(async ([response, profileResponse]) => {
        if (!active) return;
        if (response.status === 401) { setStatus("signed-out"); return; }
        if (!response.ok) { setErrorStatus(response.status); setStatus("error"); return; }
        const body: { notifications: MyRobleNotification[] } = await response.json();
        if (active) {
          setNotifications(body.notifications);
          if (profileResponse?.ok) {
            const profileBody: { profile?: { notificationsEnabled?: boolean; mutedNotifications?: string[] } } = await profileResponse.json();
            setEnabled(profileBody.profile?.notificationsEnabled !== false);
            setMuted(profileBody.profile?.mutedNotifications ?? []);
          }
          setStatus("ready");
        }
      })
      .catch(() => { if (active) { setErrorStatus(0); setStatus("error"); } });
    return () => { active = false; };
  }, [attempt]);

  const query = search.trim().toLocaleLowerCase("es");
  const permitted = notifications.filter(item => enabled && !muted.includes(notificationCategory(item.type)));
  const filtered = permitted.filter(item => (category === "all" || notificationCategory(item.type) === category) &&
    (!query || [item.title, item.message, typeLabel(item.type)].some(value => value.toLocaleLowerCase("es").includes(query))));
  const visible = filtered.filter(item => !unreadOnly || !item.read);
  const unread = filtered.filter(item => !item.read).length;

  const markRead = async (id: string) => {
    if (busyId) return;
    setBusyId(id); setActionError("");
    try {
      const response = await fetch(`/api/activity/notifications/${encodeURIComponent(id)}/read`, {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}",
      });
      const body: { error?: string } = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo marcar el aviso.");
      setNotifications(current => current.map(item => item.id === id ? { ...item, read: true } : item));
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "No se pudo marcar el aviso."); }
    finally { setBusyId(""); }
  };

  const markVisibleRead = async () => {
    const targets = visible.filter(item => !item.read);
    if (busyId || !targets.length) return;
    setBusyId("all"); setActionError("");
    let completed = 0;
    try {
      for (const item of targets) {
        const response = await fetch(`/api/activity/notifications/${encodeURIComponent(item.id)}/read`, {
          method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}",
        });
        if (!response.ok) throw new Error("No se pudieron marcar todos los avisos. Los anteriores sí se guardaron.");
        setNotifications(current => current.map(value => value.id === item.id ? { ...value, read: true } : value));
        completed++;
      }
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "No se pudieron marcar los avisos."); }
    finally { setBusyId(""); }
    return completed;
  };

  return <AppShell>
    <header className="topbar"><div className="page-intro"><h1>Notificaciones</h1><p>Lo que ocurre en tus proyectos</p></div></header>
    <p className="preview-note">Avisos de tu cuenta compartidos con la app móvil. Puedes marcarlos como leídos.</p>
    {status === "loading" && <div className="empty-panel" role="status"><Icon name="bell" size={36} /><h2>Consultando avisos…</h2></div>}
    {status === "signed-out" && <div className="empty-panel"><Icon name="user" size={36} /><h2>Inicia sesión para ver tus avisos</h2><Link href="/login" className="solid-action">Iniciar sesión</Link></div>}
    {status === "error" && <RobleReadError title="No pudimos cargar tus avisos" icon="bell" status={errorStatus} onRetry={() => { setStatus("loading"); setAttempt(value => value + 1); }} />}
    {status === "ready" && <><div className="roble-filter-row"><div><label className="roble-search-label" htmlFor="roble-notification-search">Buscar avisos</label><input id="roble-notification-search" className="roble-project-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Título, mensaje o tipo" /></div></div>
      <div className="roble-filter-row"><div><label className="roble-search-label" htmlFor="notification-category">Categoría</label><select id="notification-category" className="roble-project-search" value={category} onChange={event => setCategory(event.target.value as NotificationCategory | "all")}><option value="all">Todas las categorías</option>{Object.entries(notificationCategoryLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></div></div>
      <div className="explore-tabs" role="tablist" aria-label="Filtrar avisos reales"><button type="button" role="tab" aria-selected={!unreadOnly} className={!unreadOnly ? "active" : ""} onClick={() => setUnreadOnly(false)}>Todos ({filtered.length})</button><button type="button" role="tab" aria-selected={unreadOnly} className={unreadOnly ? "active" : ""} onClick={() => setUnreadOnly(true)}>No leídos ({unread})</button></div>
      <div className="notification-actions"><Link href="/perfil/ajustes/notificaciones" className="profile-link">Preferencias de avisos</Link><button type="button" className="profile-link" disabled={!!busyId || unread === 0} onClick={() => { void markVisibleRead(); }}>{busyId === "all" ? "Guardando…" : "Marcar visibles como leídas"}</button></div>
      {actionError && <p role="alert" className="wizard-error">{actionError}</p>}<section className="surface-panel notification-list">{visible.length === 0 ? <div className="empty-panel"><Icon name="bell" size={30} /><h2>{notifications.length ? "No hay avisos con este filtro o tus preferencias los ocultan" : "Aún no tienes avisos en Roble"}</h2></div> : visible.map(item => <article className={`notification-entry ${item.read ? "" : "unread"}`} key={item.id}><div className="notification-row roble-notification-row"><span className="project-icon"><Icon name="bell" /></span><span><strong>{item.title || typeLabel(item.type)}</strong><span>{item.message}</span><small>{typeLabel(item.type)}{dateLabel(item.createdAt) ? ` · ${dateLabel(item.createdAt)}` : ""}</small>{notificationHref(item) && <Link href={notificationHref(item)!} className="profile-link">Abrir detalle</Link>}</span>{!item.read && <i aria-label="No leída" />}</div>{!item.read && <button type="button" className="outline-action" disabled={!!busyId} onClick={() => markRead(item.id)}>{busyId === item.id ? "Guardando…" : "Marcar como leído"}</button>}</article>)}</section>
    </>}
  </AppShell>;
}
