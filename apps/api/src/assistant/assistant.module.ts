import { Module } from "@nestjs/common";
import { StateModule } from "../state/state.module";
import { AssistantController } from "./assistant.controller";
import { AssistantService } from "./assistant.service";

@Module({
  imports: [StateModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
