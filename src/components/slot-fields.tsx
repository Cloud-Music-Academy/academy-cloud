import { WEEKDAYS } from "@/lib/format";

/** Weekday checkboxes + start time + duration, shared by batch create / add-slot forms. */
export function SlotFields({ defaultDuration = 60 }: { defaultDuration?: number }) {
  return (
    <div className="space-y-2">
      <span className="label">Weekly schedule</span>
      <div className="flex flex-wrap gap-1.5">
        {WEEKDAYS.map((d, i) => (
          <label key={d} className="cursor-pointer">
            <input type="checkbox" name="weekday" value={i} className="peer sr-only" />
            <span className="inline-block rounded-md border border-zinc-300 px-2 py-1 text-xs peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-100">
              {d}
            </span>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="label">Start time</span><input className="input" type="time" name="start_time" required /></label>
        <label className="block"><span className="label">Minutes</span><input className="input" type="number" name="slot_duration" min={15} max={240} step={5} defaultValue={defaultDuration} required /></label>
      </div>
    </div>
  );
}
