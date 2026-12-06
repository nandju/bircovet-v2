/** Notifications : « tout marquer comme lu » pour la personne connectée. */
import { visibleTo } from "../notifications";
import { produce, type Service } from "./core";

export const markNotificationsRead: Service<void> = (db, ctx) =>
  produce(db, (d) => {
    for (const n of d.notifications) if (visibleTo(n, ctx.user) && !n.readBy?.includes(ctx.user.id)) n.readBy = [...(n.readBy ?? []), ctx.user.id];
  });
