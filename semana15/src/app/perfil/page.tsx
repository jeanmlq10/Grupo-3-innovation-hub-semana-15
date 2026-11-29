"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { RobleReadError } from "@/components/RobleReadError";
import type { Trajectory } from "@/lib/roble/use-own-trajectory";

type Profile = { name: string; username: string; bio: string; career: string; avatarIcon: string } | null;
type Summary = { profile: Profile; stats: Trajectory["summary"] };
type Identity = { userId: string; name: string; email: string };
const commitmentLabels = { newcomer: "Nuevo", low: "Bajo", medium: "Medio", high: "Alto" };

export default function ProfilePage() {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [errorStatus, setErrorStatus] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" }),
      fetch("/api/profile/me", { credentials: "same-origin", cache: "no-store" }),
    ]).then(async ([auth, profile]) => {
      if (!active) return;
      if (auth.status === 401 || profile.status === 401) { setStatus("signed-out"); return; }
      if (!auth.ok || !profile.ok) { setErrorStatus(!auth.ok ? auth.status : profile.status); setStatus("error"); return; }
      const [authBody, profileBody] = await Promise.all([auth.json(), profile.json()]);
      if (active) { setIdentity(authBody.user); setSummary(profileBody); setStatus("ready"); }
    }).catch(() => { if (active) { setErrorStatus(0); setStatus("error"); } });
    return () => { active = false; };
  }, [attempt]);

  const profile = summary?.profile, stats = summary?.stats;
  const name = profile?.name || identity?.name || "Tu perfil";
  const commitment = stats ? commitmentLabels[stats.commitment] : "Nuevo";
  const role = stats?.projectsCreated ? "Creador/a de proyectos" : stats?.participations ? "Colaborador/a" : profile?.career || "Nuevo en Proyéctate";
  const indicators = stats ? [
    { icon: "folder" as const, value: stats.projectsCompleted, label: "Proyectos completados" },
    { icon: "check" as const, value: stats.tasksCompleted, label: "Tareas completadas" },
    { icon: "user" as const, value: stats.participations, label: "Participaciones en proyectos" },
    { icon: "clock" as const, value: commitment, label: "Compromiso en la plataforma" },
  ] : [];
  const performance = stats ? [
    { label: "Colaboración", value: stats.collaboration },
    { label: "Cumplimiento", value: stats.fulfillment },
    { label: "Calidad de aportes", value: stats.quality },
  ] : [];

  return <AppShell><header className="topbar"><div className="page-intro"><h1>Perfil</h1><p>Tu información compartida con la app móvil</p></div></header>
    {status === "loading" && <div className="empty-panel" role="status"><h2>Consultando tu perfil en Roble…</h2></div>}
    {status === "signed-out" && <div className="empty-panel"><h2>Inicia sesión para ver tu perfil</h2><Link className="solid-action" href="/login">Iniciar sesión</Link></div>}
    {status === "error" && <RobleReadError title="No pudimos cargar tu perfil" icon="user" status={errorStatus} onRetry={() => { setStatus("loading"); setAttempt(value => value + 1); }} />}
    {status === "ready" && identity && summary && <div className="profile-grid"><div>
      <section className="surface-panel profile-card"><ProfileAvatar name={name} avatarIcon={profile?.avatarIcon || "sprout"} /><h2>{name}</h2>
        {profile?.username && <p>@{profile.username}</p>}{profile?.career && <p>{profile.career}</p>}{profile?.bio && <p>{profile.bio}</p>}
        {!profile && <p>Completa tu perfil para mostrar más información.</p>}
        <div className="profile-badges"><span>{role}</span><span>Compromiso: {commitment}</span><span>Activo en {stats?.activeProjects ?? 0} {(stats?.activeProjects ?? 0) === 1 ? "proyecto" : "proyectos"}</span></div>
        <Link className="outline-action" href="/perfil/editar"><Icon name="edit" size={17} /> Editar perfil</Link></section>
      <nav className="profile-menu" aria-label="Opciones de perfil"><Link href="/mis-proyectos/roble"><Icon name="folder" />Mis proyectos<span>›</span></Link><Link href="/postulaciones/roble"><Icon name="clock" />Mis postulaciones<span>›</span></Link><Link href="/mensajes"><Icon name="chat" />Mensajes<span>›</span></Link><Link href="/notificaciones/roble"><Icon name="bell" />Notificaciones<span>›</span></Link><Link href="/perfil/ajustes"><Icon name="shield" />Configuración<span>›</span></Link><Link href="/cuenta"><Icon name="user" />Mi cuenta de Roble<span>›</span></Link></nav>
    </div><div className="profile-summary"><section><div className="section-heading"><h2>Resumen de trayectoria</h2><Link href="/perfil/trayectoria">Ver más ›</Link></div><div className="stats-grid">{indicators.map(item => <div className="stat-card" key={item.label}><Icon name={item.icon} /><strong>{item.value}</strong><span>{item.label}</span></div>)}</div></section>
      <section className="profile-performance"><div className="section-heading"><h2>Desempeño</h2></div>{performance.map(item => <div className="performance-row" key={item.label}><span>{item.label}</span><div className="performance-track" role="progressbar" aria-label={item.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.value === null ? undefined : Math.round(item.value * 100)}><i style={{ width: `${Math.round((item.value ?? 0) * 100)}%` }} /></div><b>{item.value === null ? "—" : `${Math.round(item.value * 100)}%`}</b></div>)}</section>
      <Link className="profile-participations" href="/perfil/trayectoria">Proyectos en los que he participado ({stats?.participations ?? 0}) ›</Link>
    </div></div>}
  </AppShell>;
}
