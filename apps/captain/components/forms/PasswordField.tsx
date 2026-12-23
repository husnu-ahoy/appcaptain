"use client";

import { PASSWORD_RULES } from "@ahoy/shared";
import { useState } from "react";
import { Icon } from "../ds";
import { Input } from "../ui";

type InputProps = React.ComponentProps<typeof Input>;

/** Şifre kutusu: göz düğmesi yazılanı gösterir; telefon klavyesi harfleri kendiliğinden değiştirmez. */
export function PasswordInput(props: Omit<InputProps, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="cp-pw">
      <Input {...props} type={visible ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button
        type="button"
        className="cp-pw-eye"
        aria-label={visible ? "Şifreyi gizle" : "Şifreyi göster"}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        <Icon name={visible ? "eye-off" : "eye"} />
      </button>
    </div>
  );
}

/** Kurallar baştan görünür ve yazdıkça tek tek işaretlenir. */
export function PasswordRules({ value }: { value: string }) {
  return (
    <ul className="cp-pw-rules" aria-label="Şifre kuralları">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(value);
        return (
          <li key={rule.id} data-ok={ok || undefined}>
            <Icon name="check" className="cp-icon--sm" />
            {rule.label}
            <span className="cp-pw-sr">{ok ? " (tamam)" : " (eksik)"}</span>
          </li>
        );
      })}
    </ul>
  );
}
