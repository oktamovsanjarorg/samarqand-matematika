import { Block, List } from "@samarqand/ui";
import { CalendarDays, ClipboardCheck, ListChecks } from "lucide-react";
import { BackLink } from "../components/BackNav";
import { Bleed, LinkRow, PageHead } from "../components/today/LinkRow";

const icon = { size: 22, "aria-hidden": true } as const;

/** R-10 (panel-18): bankdagi savollar uch xil testga aylanadi; haftalik va sinov imtihoni eski muharrirda */
export function BankTypePage() {
  return (
    <Bleed>
      <div className="px-4 md:px-0">
        <BackLink to="/tests/new" label="Yangi test" />
      </div>
      <PageHead title="Savollar bankidan" sub="Qanday test?" />
      <Block flush>
        <List>
          <LinkRow
            to="/weekly/new"
            title="Haftalik test"
            sub="Dushanbadan yakshanbagacha, yechim rasmi bilan. Savollarni birma-bir tanlaysiz"
            icon={<CalendarDays {...icon} />}
          />
          <LinkRow
            to="/mocks/new"
            title="Sinov imtihoni"
            sub="Milliy sertifikat shabloni, vaqtli"
            icon={<ClipboardCheck {...icon} />}
          />
          <LinkRow
            to="/tests/new/bank/simple"
            title="Oddiy test"
            sub="Mavzu va qiyinlik boʻyicha tasodifiy savollar, vaqti va shartlarini oʻzingiz belgilaysiz"
            icon={<ListChecks {...icon} />}
          />
        </List>
      </Block>
    </Bleed>
  );
}
