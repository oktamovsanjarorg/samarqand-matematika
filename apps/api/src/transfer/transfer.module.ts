import { Module } from "@nestjs/common";
import { MediaModule } from "../storage/media.module";
import { TransferController } from "./transfer.controller";
import { TransferPhotosService } from "./transfer-photos.service";
import { TransferService } from "./transfer.service";

@Module({
  imports: [MediaModule],
  controllers: [TransferController],
  providers: [TransferService, TransferPhotosService],
})
export class TransferModule {}
