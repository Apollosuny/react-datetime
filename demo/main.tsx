import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { DateRangeField, DateTimeField, type DateRange, type DateTimeFieldProps } from "../src";
import "../src/style.css";
import "./demo.css";

type FieldProps = Omit<DateTimeFieldProps, "onChange">;

function Field({ label, onChange, ...props }: FieldProps & { label: string; onChange: (value: string) => void }) {
  return (
    <label>
      <span>{label}</span>
      <DateTimeField lang="vi" {...props} onChange={onChange} />
      <code>{JSON.stringify(props.value)}</code>
    </label>
  );
}

const isWeekend = (date: string) => [0, 6].includes(new Date(date).getUTCDay());

const TODAY = "2026-12-26";
const PRESETS = [
  { label: "7 ngày qua", from: "2026-12-20", to: TODAY },
  { label: "30 ngày qua", from: "2026-11-27", to: TODAY },
  { label: "Tháng này", from: "2026-12-01", to: TODAY },
  { label: "Tháng trước", from: "2026-11-01", to: "2026-11-30" },
];

function Demo() {
  const [leave, setLeave] = useState<DateRange>({ from: "", to: "" });
  const [report, setReport] = useState<DateRange>({ from: "2026-12-20", to: TODAY });
  const dialog = useRef<HTMLDialogElement>(null);
  const [dark, setDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  const [hour12, setHour12] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({ otFrom: "18:30", call: "2026-12-28T09:00", callEnd: "" });
  const bind = (key: string) => ({ value: values[key] ?? "", onChange: (value: string) => setValues((all) => ({ ...all, [key]: value })), hour12 });
  document.documentElement.classList.toggle("dark", dark);
  return (
    <main>
      <header><h1>react-datetime</h1><button type="button" onClick={() => setHour12(!hour12)}>{hour12 ? "24h" : "12h"}</button><button type="button" onClick={() => setDark(!dark)}>{dark ? "Sáng" : "Tối"}</button></header>
      <Field label="Lịch họp" kind="datetime" {...bind("meeting")} />
      <div className="field">
        <span id="leave">Nghỉ phép</span>
        <DateRangeField lang="vi" aria-labelledby="leave" value={leave} onChange={setLeave} isDateDisabled={isWeekend} min="2026-12-26" maxDays={30} />
        <code>{JSON.stringify(leave)}</code>
      </div>
      <div className="field">
        <span id="report">Kỳ báo cáo</span>
        <DateRangeField lang="vi" aria-labelledby="report" value={report} onChange={setReport} max={TODAY} presets={PRESETS} />
        <code>{JSON.stringify(report)}</code>
      </div>
      <section>
        <Field label="Làm thêm từ" kind="time" {...bind("otFrom")} />
        <Field label="Đến" kind="time" from={values.otFrom} {...bind("otTo")} />
      </section>
      <Field label="Ngày sinh" kind="date" max={TODAY} {...bind("birthday")} />
      <button type="button" onClick={() => dialog.current?.showModal()}>Mở trong dialog</button>
      <dialog ref={dialog}><Field label="Họp lúc" kind="datetime" {...bind("call")} /><Field label="Đến" kind="datetime" from={values.call} min={values.call} {...bind("callEnd")} /></dialog>
      <p>Gõ được: <kbd>15/3 9h30</kbd> <kbd>mai 8h tối</kbd> <kbd>t6 tuần sau 3pm</kbd> <kbd>150320260930</kbd></p>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Demo />);
