import { sb } from "./supabase";
import { uploadFile } from "./files";

export type NewTask = { teamId: string; userId: string; title: string; description: string; priority: string; dueDate: string | null; assignees: string[] | "all"; files?: File[] };

export async function createTask(t: NewTask) {
  const c = sb();
  const { data, error } = await c.from("tasks").insert({ team_id: t.teamId, title: t.title.trim(), description: t.description.trim(), priority: t.priority, due_date: t.dueDate || null, assign_all: t.assignees === "all", created_by: t.userId }).select("id").single();
  if (error || !data) throw new Error(error?.message || "تعذّر إنشاء المهمة");
  if (t.assignees !== "all" && t.assignees.length) {
    const { error: e2 } = await c.from("task_assignments").insert(t.assignees.map((u) => ({ task_id: data.id, user_id: u, team_id: t.teamId })));
    if (e2) throw new Error(e2.message);
  }
  for (const f of t.files ?? []) {
    const up = await uploadFile(t.teamId, "tasks", f);
    await c.from("task_files").insert({ task_id: data.id, team_id: t.teamId, uploader: t.userId, kind: "brief", name: up.name, path: up.path, size: up.size, mime: up.mime });
  }
  return data.id as string;
}
