// Google Agenda : OAuth par utilisateur, file d'envois avec re-tentatives,
// flux iCal privé. GcalService est exporté : OpsModule l'appelle après
// chaque écriture d'état pour répercuter les changements vers Google.
import { Module } from "@nestjs/common";
import { StateModule } from "../state/state.module";
import { GcalController } from "./gcal.controller";
import { GcalService } from "./gcal.service";
import { GCAL_TRANSPORT, googleTransport } from "./gcal.transport";

@Module({
  imports: [StateModule],
  controllers: [GcalController],
  providers: [GcalService, { provide: GCAL_TRANSPORT, useValue: googleTransport }],
  exports: [GcalService],
})
export class GcalModule {}
