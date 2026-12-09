import { useState } from "react";
import { Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { districtsFor, mandalsFor, OTHER_LOCATION, STATES } from "./locations";
import { C, Field, font, Icon, inputStyle, PATH, T } from "./ui";

type LocationValue = { state: string; district: string; mandal: string; village: string };

function SelectField({
  label,
  value,
  placeholder,
  options,
  error,
  disabled,
  isCustom,
  onSelect,
  onCustomChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  options: string[];
  error?: string;
  disabled?: boolean;
  isCustom: boolean;
  onSelect: (v: string) => void;
  onCustomChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const filtered = options.filter((o) => o.toLowerCase().includes(search.trim().toLowerCase()));

  if (options.length === 0) {
    return (
      <Field
        label={label}
        placeholder={placeholder}
        editable={!disabled}
        value={value}
        onChangeText={onCustomChange}
        error={error}
      />
    );
  }

  return (
    <View style={{ gap: 6 }}>
      <T s={12} w={700}>{label}</T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => { setSearch(""); setOpen(true); }}
        style={[
          inputStyle,
          { flexDirection: "row", alignItems: "center", justifyContent: "space-between", opacity: disabled ? 0.5 : 1 },
          !!error && !isCustom && { borderColor: C.red },
        ]}
      >
        <T s={15} c={isCustom || value ? C.ink : "#7b8f93"} numberOfLines={1} style={{ flex: 1 }}>
          {isCustom ? "Other (enter manually)" : value || placeholder}
        </T>
        <Icon d={PATH.down} size={18} color={C.muted} />
      </Pressable>
      {error && !isCustom ? <T s={12} w={700} c={C.red}>{error}</T> : null}

      {isCustom ? (
        <Field
          label={`Enter ${label.toLowerCase()} name`}
          placeholder={`Type your ${label.toLowerCase()}`}
          value={value}
          onChangeText={onCustomChange}
          error={error}
        />
      ) : null}

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(6,47,58,0.45)", justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "80%", padding: 16, gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <T s={18} w={800}>Select {label}</T>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setOpen(false)} style={{ padding: 6 }}>
                <Icon d={PATH.close} size={22} color={C.ink} />
              </Pressable>
            </View>
            <TextInput
              placeholder={`Search ${label.toLowerCase()}...`}
              placeholderTextColor="#7b8f93"
              value={search}
              onChangeText={setSearch}
              style={[inputStyle, font(400)]}
            />
            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 380 }}>
              {filtered.map((item) => {
                const selected = !isCustom && item === value;
                return (
                  <Pressable
                    key={item}
                    onPress={() => { onSelect(item); setOpen(false); }}
                    style={{
                      paddingVertical: 13,
                      paddingHorizontal: 10,
                      borderBottomWidth: 1,
                      borderBottomColor: C.rowLine,
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      backgroundColor: selected ? C.tint : "#fff",
                      borderRadius: selected ? 10 : 0,
                    }}
                  >
                    <T s={15} w={selected ? 700 : 400} c={selected ? C.primary : C.ink}>{item}</T>
                    {selected ? <Icon d={PATH.check} size={18} color={C.primary} /> : null}
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => { onSelect(OTHER_LOCATION); setOpen(false); }}
                style={{ paddingVertical: 14, paddingHorizontal: 10 }}
              >
                <T s={15} w={700} c={C.primary}>Other (enter manually)</T>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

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

  return (
    <View style={{ gap: 10 }}>
      <SelectField
        label="State"
        value={value.state}
        placeholder="Select state"
        options={STATES}
        error={errors.state}
        isCustom={customState}
        onSelect={(v) => {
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
        onCustomChange={(v) => onChange({ state: v })}
      />

      <SelectField
        label="District"
        value={value.district}
        placeholder={value.state ? "Select district" : "Select a state first"}
        options={districts}
        disabled={!value.state}
        error={errors.district}
        isCustom={customDistrict}
        onSelect={(v) => {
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
        onCustomChange={(v) => onChange({ district: v, mandal: "" })}
      />

      <SelectField
        label="Mandal"
        value={value.mandal}
        placeholder={value.district ? "Select mandal" : "Select a district first"}
        options={mandals}
        disabled={!value.district}
        error={errors.mandal}
        isCustom={customMandal}
        onSelect={(v) => {
          if (v === OTHER_LOCATION) {
            setCustomMandal(true);
            onChange({ mandal: "" });
          } else {
            setCustomMandal(false);
            onChange({ mandal: v });
          }
        }}
        onCustomChange={(v) => onChange({ mandal: v })}
      />

      <Field
        label="Village"
        placeholder="Enter your village / town"
        value={value.village}
        onChangeText={(v) => onChange({ village: v })}
        error={errors.village}
      />
    </View>
  );
}
