"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { RobleReadError } from "@/components/RobleReadError";
import { RobleProjectThumbnail } from "@/components/RobleProjectThumbnail";
import type { PublishedExploreProject } from "@/lib/roble/public-projects";
import { emptyExploreSelection, matchesExploreSelection, roleNames, type ExploreSelection, type RoleFilter } from "@/lib/roble/explore-filters";

export default function RobleExplorePage() {
  const [projects, setProjects] = useState<PublishedExploreProject[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [errorStatus, setErrorStatus] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Todas");
  const [filters, setFilters] = useState<ExploreSelection>(emptyExploreSelection);

  useEffect(() => {
    let active = true;
    fetch("/api/projects/explore", { credentials: "same-origin", cache: "no-store" })
      .then(async response => {
        if (!active) return;
        if (response.status === 401) { setStatus("signed-out"); return; }
        if (!response.ok) { setErrorStatus(response.status); setStatus("error"); return; }
        const body: { projects: PublishedExploreProject[] } = await response.json();
        if (active) { setProjects(body.projects); setStatus("ready"); }
      })
      .catch(() => { if (active) { setErrorStatus(0); setStatus("error"); } });
    return () => { active = false; };
  }, [attempt]);

  const categories = ["Todas", ...Array.from(new Set(projects.flatMap(project => project.categories)))];
  const query = search.trim().toLocaleLowerCase("es");
  const visible = projects.filter(project =>
    matchesExploreSelection(project, filters) &&
    (category === "Todas" || project.categories.includes(category)) &&
    (!query || [project.name, project.description, ...project.categories].some(value => value.toLocaleLowerCase("es").includes(query)))
  );

  const activeCount = Number(filters.creationDate !== "all") + Number(filters.taskAvailability !== "all") + Number(filters.memberAvailability !== "all") + Number(filters.roles.length > 0) + Number(category !== "Todas");
  const toggleRole = (role: RoleFilter) => setFilters(current => ({ ...current, roles: current.roles.includes(role) ? current.roles.filter(value => value !== role) : [...current.roles, role] }));

  return <AppShell>
    <header className="topbar"><div className="page-intro"><h1>Explorar proyectos</h1><p>Descubre ideas y únete a las que te inspiren</p></div></header>
    <p className="preview-note">Proyectos publicados en Roble con la misma cuenta de la app móvil.</p>
    {status === "loading" && <div className="empty-panel" role="status"><Icon name="search" size={36} /><h2>Consultando proyectos…</h2></div>}
    {status === "signed-out" && <div className="empty-panel"><Icon name="user" size={36} /><h2>Inicia sesión para explorar</h2><p>Usa la misma cuenta de la app móvil.</p><Link href="/login" className="solid-action">Iniciar sesión</Link></div>}
    {status === "error" && <RobleReadError title="No pudimos cargar proyectos" icon="folder" status={errorStatus} onRetry={() => { setStatus("loading"); setAttempt(value => value + 1); }} />}
    {status === "ready" && <>
      <div className="roble-filter-row"><div><label className="roble-search-label" htmlFor="roble-explore-search">Buscar proyectos</label><input id="roble-explore-search" className="roble-project-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nombre, descripción o categoría" /></div><div><label className="roble-search-label" htmlFor="roble-explore-category">Categoría</label><select id="roble-explore-category" className="roble-project-search" value={category} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option key={item}>{item}</option>)}</select></div></div>
      <details className="roble-explore-filters">
        <summary>Filtros avanzados{activeCount > 0 ? ` (${activeCount})` : ""}</summary>
        <div className="roble-filter-row">
          <div><label className="roble-search-label" htmlFor="roble-date-filter">Fecha de creación</label><select id="roble-date-filter" className="roble-project-search" value={filters.creationDate} onChange={event => setFilters(current => ({ ...current, creationDate: event.target.value as ExploreSelection["creationDate"] }))}><option value="all">Cualquier fecha</option><option value="last7Days">Últimos 7 días</option><option value="last30Days">Últimos 30 días</option><option value="older">Más antiguos</option></select></div>
          <div><label className="roble-search-label" htmlFor="roble-task-filter">Disponibilidad de tareas</label><select id="roble-task-filter" className="roble-project-search" value={filters.taskAvailability} onChange={event => setFilters(current => ({ ...current, taskAvailability: event.target.value as ExploreSelection["taskAvailability"] }))}><option value="all">Todas</option><option value="withOpenTasks">Con tareas disponibles</option><option value="withoutOpenTasks">Sin tareas disponibles</option></select></div>
          <div><label className="roble-search-label" htmlFor="roble-member-filter">Disponibilidad del equipo</label><select id="roble-member-filter" className="roble-project-search" value={filters.memberAvailability} onChange={event => setFilters(current => ({ ...current, memberAvailability: event.target.value as ExploreSelection["memberAvailability"] }))}><option value="all">Todos</option><option value="withOpenSpots">Con cupos abiertos</option><option value="withoutOpenSpots">Sin cupos abiertos</option></select></div>
        </div>
        <fieldset className="roble-role-filters"><legend>Roles del proyecto</legend><div className="filter-options">{(["designer", "developer", "leader", "communicator", "other"] as RoleFilter[]).map(role => <label className={`filter-option${filters.roles.includes(role) ? " selected" : ""}`} key={role}><input type="checkbox" checked={filters.roles.includes(role)} onChange={() => toggleRole(role)} />{role === "other" ? "Otros" : roleNames[role]}</label>)}</div></fieldset>
        {activeCount > 0 && <button className="text-action" type="button" onClick={() => { setFilters(emptyExploreSelection); setCategory("Todas"); }}>Limpiar filtros</button>}
      </details>
      <p className="roble-results-count" aria-live="polite">{visible.length} {visible.length === 1 ? "proyecto" : "proyectos"}</p>
      {visible.length === 0 ? <div className="empty-panel"><Icon name="folder" size={36} /><h2>{projects.length ? "No encontramos proyectos con esos filtros" : "Todavía no hay proyectos publicados"}</h2></div> : <div className="project-grid">{visible.map(project => <Link href={`/explorar/roble/${encodeURIComponent(project.id)}`} className="project-card" key={project.id}><div className="project-card-head"><RobleProjectThumbnail projectId={project.id} hasImage={project.hasImage} /><h3>{project.name}</h3></div><p>{project.description || "Sin descripción todavía."}</p><div className="project-meta">{project.categories.map(item => <span className="category-chip" key={item}>{item}</span>)}{project.acceptedMembersCount > 0 && <span className="category-chip">{project.acceptedMembersCount} miembros</span>}</div></Link>)}</div>}
    </>}
  </AppShell>;
}
