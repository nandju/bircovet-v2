// Crée un dossier de reproduction dans la clinique de test via l'API réelle
// (connexion DG → état → POST /api/ops), puis affiche l'id créé.
// Usage : DATABASE_URL=... npx tsx prisma/_dyn-repro-case.ts
import "dotenv/config";

const API = "http://localhost:3001/api";

(async () => {
  const login = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "dg@cliva.demo", password: "DynTest-2026!" }),
  }).then((r) => r.json() as Promise<{ accessToken?: string }>);
  if (!login.accessToken) throw new Error(`login : ${JSON.stringify(login)}`);
  const auth = { Authorization: `Bearer ${login.accessToken}`, "Content-Type": "application/json" };

  const state = (await fetch(`${API}/state`, { headers: auth }).then((r) => r.json())) as { data?: { patients?: { id: string; sex?: string; species?: string; vitalStatus?: string; archived?: boolean }[] } };
  const female = state.data?.patients?.find((p) => p.sex === "femelle" && p.vitalStatus === "vivant" && !p.archived && /chien|chat|bovin|équid|equid/i.test(p.species ?? ""));
  if (!female) throw new Error("aucune femelle candidate dans l'état");

  const op = await fetch(`${API}/ops`, {
    method: "POST",
    headers: auth,
    body: JSON.stringify({ name: "reproduction.dossier.creer", input: { femaleId: female.id }, opKey: crypto.randomUUID(), clientNow: new Date().toISOString() }),
  }).then((r) => r.json() as Promise<{ ok?: boolean; id?: string; error?: string; data?: string }>);
  console.log("REPRO " + JSON.stringify({ patient: female.id, result: op }));
})().catch((e) => { console.error("ERR", e); process.exit(1); });
