import { useConsole } from "../ctx";
import { Card, Table } from "../ui";

export default function Journal() {
  const { db } = useConsole();
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold text-ink">Journal</h1>
        <p className="text-sm text-gray-500">Toutes les actions faites dans la console, avec leur auteur.</p>
      </div>
      <Card>
        <Table rows={db.audit} empty="Aucune action pour l'instant." cols={[{ h: "Date", r: (a) => new Date(a.at).toLocaleString("fr-FR") }, { h: "Par", r: (a) => db.members.find((m) => m.id === a.byId)?.name ?? a.byId }, { h: "Action", r: (a) => a.action }, { h: "Détail", r: (a) => a.target }]} />
      </Card>
    </>
  );
}
