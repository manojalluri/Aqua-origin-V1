"use client";
import { useState } from "react";
import { districtsFor, mandalsFor, OTHER_LOCATION, STATES } from "@/lib/locations";
import { Input, Select } from "./ui";

type LocationValue = { state: string; district: string; mandal: string; village: string };

export function LocationFields({
  value,
  errors,
  onChange,
}: {
  value: LocationValue;
  errors: Record<string, string>;
  onChange: (patch: Partial<LocationValue>) => void;
}) {
  const [customState, setCustomState] = useState(() => !!value.state && !STATES.includes(value.state));
  const [customDistrict, setCustomDistrict] = useState(() => {
    const ds = districtsFor(value.state);
    return !!value.district && ds.length > 0 && !ds.includes(value.district);
  });
  const [customMandal, setCustomMandal] = useState(() => {
    const ms = mandalsFor(value.state, value.district);
    return !!value.mandal && ms.length > 0 && !ms.includes(value.mandal);
  });

  const districts = customState ? [] : districtsFor(value.state);
  const mandals = customState || customDistrict ? [] : mandalsFor(value.state, value.district);

  const stateSelectValue = customState ? OTHER_LOCATION : STATES.includes(value.state) ? value.state : "";
  const districtSelectValue = customDistrict ? OTHER_LOCATION : districts.includes(value.district) ? value.district : "";
  const mandalSelectValue = customMandal ? OTHER_LOCATION : mandals.includes(value.mandal) ? value.mandal : "";

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <Select
          label="State"
          name="state"
          value={stateSelectValue}
          error={customState ? undefined : errors.state}
          onChange={(e) => {
            const v = e.target.value;
            if (v === OTHER_LOCATION) {
              setCustomState(true);
              setCustomDistrict(true);
              setCustomMandal(true);
              onChange({ state: "", district: "", mandal: "" });
            } else {
              setCustomState(false);
              setCustomDistrict(false);
              setCustomMandal(false);
              onChange({ state: v, district: "", mandal: "" });
            }
          }}
        >
          <option value="">Select state</option>
          {STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
          <option value={OTHER_LOCATION}>Other (enter manually)</option>
        </Select>
        {customState && (
          <Input
            label="Enter state name"
            name="stateCustom"
            placeholder="e.g. Assam"
            value={value.state}
            error={errors.state}
            onChange={(e) => onChange({ state: e.target.value })}
          />
        )}
      </div>

      <div className="space-y-2">
        {districts.length > 0 ? (
          <>
            <Select
              label="District"
              name="district"
              value={districtSelectValue}
              error={customDistrict ? undefined : errors.district}
              onChange={(e) => {
                const v = e.target.value;
                if (v === OTHER_LOCATION) {
                  setCustomDistrict(true);
                  setCustomMandal(true);
                  onChange({ district: "", mandal: "" });
                } else {
                  setCustomDistrict(false);
                  setCustomMandal(false);
                  onChange({ district: v, mandal: "" });
                }
              }}
            >
              <option value="">Select district</option>
              {districts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
              <option value={OTHER_LOCATION}>Other (enter manually)</option>
            </Select>
            {customDistrict && (
              <Input
                label="Enter district name"
                name="districtCustom"
                placeholder="Enter your district"
                value={value.district}
                error={errors.district}
                onChange={(e) => onChange({ district: e.target.value })}
              />
            )}
          </>
        ) : (
          <Input
            label="District"
            name="district"
            placeholder={value.state ? "Enter your district" : "Select a state first"}
            disabled={!value.state}
            value={value.district}
            error={errors.district}
            onChange={(e) => onChange({ district: e.target.value, mandal: "" })}
          />
        )}
      </div>

      <div className="space-y-2">
        {mandals.length > 0 ? (
          <>
            <Select
              label="Mandal"
              name="mandal"
              value={mandalSelectValue}
              error={customMandal ? undefined : errors.mandal}
              onChange={(e) => {
                const v = e.target.value;
                if (v === OTHER_LOCATION) {
                  setCustomMandal(true);
                  onChange({ mandal: "" });
                } else {
                  setCustomMandal(false);
                  onChange({ mandal: v });
                }
              }}
            >
              <option value="">Select mandal</option>
              {mandals.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
              <option value={OTHER_LOCATION}>Other (enter manually)</option>
            </Select>
            {customMandal && (
              <Input
                label="Enter mandal name"
                name="mandalCustom"
                placeholder="Enter your mandal"
                value={value.mandal}
                error={errors.mandal}
                onChange={(e) => onChange({ mandal: e.target.value })}
              />
            )}
          </>
        ) : (
          <Input
            label="Mandal"
            name="mandal"
            placeholder={value.district ? "Enter your mandal / taluk" : "Select a district first"}
            disabled={!value.district}
            value={value.mandal}
            error={errors.mandal}
            onChange={(e) => onChange({ mandal: e.target.value })}
          />
        )}
      </div>

      <Input
        label="Village"
        name="village"
        placeholder="Enter your village / town"
        value={value.village}
        error={errors.village}
        onChange={(e) => onChange({ village: e.target.value })}
      />
    </div>
  );
}
