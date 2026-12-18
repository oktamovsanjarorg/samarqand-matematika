import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { incomeMonth, salaryPayInput, staffSalaryPatch } from "@samarqand/shared";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { SalariesService } from "./salaries.service";

/** t1218: yordamchilar oyligi faqat ustozda (BR-B05: pul ustozda) */
@Roles("TEACHER")
@Controller("admin")
export class SalariesController {
  constructor(private readonly salaries: SalariesService) {}

  @Get("salaries")
  month(@Query("month") month: unknown) {
    return this.salaries.month(parseBody(incomeMonth, month));
  }

  @Post("salaries")
  pay(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.salaries.pay(u.sub, parseBody(salaryPayInput, body));
  }

  @Delete("salaries/:id")
  @HttpCode(204)
  cancel(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.salaries.cancel(u.sub, id);
  }

  @Put("staff/:id/salary")
  @HttpCode(204)
  setSalary(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.salaries.setSalary(u.sub, id, parseBody(staffSalaryPatch, body).salaryUzs);
  }

  @Get("staff/:id/salaries")
  history(@Param("id") id: string) {
    return this.salaries.history(id);
  }
}
