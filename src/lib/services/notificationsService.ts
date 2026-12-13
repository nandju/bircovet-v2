/** Notifications : « tout marquer comme lu » pour la personne connectée. */
import { visibleTo } from "../notifications";
import { produce, type Service } from "./core";

export const markNotificationsRead: Service<void> = (db, ctx) =>
  produce(db, (d) => {
    for (const n of d.notifications) if (visibleTo(n, ctx.user) && !n.readBy?.includes(ctx.user.id)) n.readBy = [...(n.readBy ?? []), ctx.user.id];
  });

/** Une notification ouverte (cliquée) est marquée comme lue pour la personne connectée. */
export const markNotificationRead: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const n = d.notifications.find((x) => x.id === id);
    if (n && !n.readBy?.includes(ctx.user.id)) n.readBy = [...(n.readBy ?? []), ctx.user.id];
  });
