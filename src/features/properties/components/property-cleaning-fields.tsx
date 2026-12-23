import { useTranslation } from "react-i18next";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useFeatureFlags } from "@/hooks/use-feature-flags";
import { cn } from "@/lib/utils";
import {
  CLEANING_DEFAULT_DURATION,
  CLEANING_MAX_DURATION,
  CLEANING_MIN_DURATION,
  type CleaningForm,
  type CleaningProblems,
  type CleaningTimeSource,
  type SupplierChoice,
} from "../lib/property-cleaning-model";

export type ChoicesState = "loading" | "ready" | "error" | "unavailable";

interface PropertyCleaningFieldsProps {
  idPrefix: string;
  form: CleaningForm;
  onChange: (patch: Partial<CleaningForm>) => void;
  problems: CleaningProblems;
  currency: string;
  suppliers: {
    state: ChoicesState;
    choices: SupplierChoice[];
    storedName: string | null;
    onRetry: () => void;
  };
  timeSource: CleaningTimeSource | null;
  disabled: boolean;
}

export function PropertyCleaningFields({
  idPrefix,
  form,
  onChange,
  problems,
  currency,
  suppliers,
  timeSource,
  disabled,
}: PropertyCleaningFieldsProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const currencyKnown = /^[A-Z]{3}$/.test(currency);
  const supplierMissing =
    form.supplierOrgId !== "" &&
    !suppliers.choices.some((choice) => choice.id === form.supplierOrgId);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Field
          label={t("propertyCleaning.fields.supplier")}
          error={problems.cleaner}
          hint={
            suppliers.state === "ready" && suppliers.choices.length === 0
              ? t("propertyCleaning.suppliers.none")
              : undefined
          }
        >
          <Select
            value={form.supplierOrgId}
            disabled={disabled || suppliers.state === "loading"}
            onChange={(event) =>
              onChange({ supplierOrgId: event.target.value })
            }
            data-testid={`${idPrefix}-supplier`}
          >
            <option value="">
              {suppliers.state === "loading"
                ? t("propertyCleaning.suppliers.loading")
                : t("propertyCleaning.suppliers.choose")}
            </option>
            {supplierMissing ? (
              <option value={form.supplierOrgId}>
                {suppliers.storedName ?? t("propertyCleaning.suppliers.stored")}
              </option>
            ) : null}
            {suppliers.choices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.covers === null
                  ? choice.name
                  : t("propertyCleaning.suppliers.covers", {
                      name: choice.name,
                      count: choice.covers,
                    })}
                {choice.hostOrigin !== undefined &&
                  ` · ${t(choice.hostOrigin ? "supplier.trusted.privateSupplier" : "supplier.trusted.marketplace")}`}
              </option>
            ))}
          </Select>
        </Field>
        {suppliers.state === "error" ? (
          <Alert
            variant="warning"
            data-testid={`${idPrefix}-suppliers-error`}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={suppliers.onRetry}
              >
                {t("propertyCleaning.retry")}
              </Button>
            }
          >
            {t("propertyCleaning.suppliers.loadError")}
          </Alert>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={
            currencyKnown
              ? t("propertyCleaning.fields.priceIn", { currency })
              : t("propertyCleaning.fields.price")
          }
          error={problems.price}
          hint={
            currencyKnown
              ? t("propertyCleaning.hints.price", { currency })
              : t("propertyCleaning.hints.noCurrency")
          }
        >
          <Input
            inputMode="decimal"
            autoComplete="off"
            value={form.price}
            disabled={disabled || !currencyKnown}
            onChange={(event) => onChange({ price: event.target.value })}
            data-testid={`${idPrefix}-price`}
          />
        </Field>

        <Field
          label={t("propertyCleaning.fields.time")}
          optional
          error={problems.time}
          hint={
            timeSource
              ? t(
                  timeSource.kind === "property"
                    ? "propertyCleaning.hints.timeProperty"
                    : "propertyCleaning.hints.timeDefault",
                  { time: timeSource.time },
                )
              : t("propertyCleaning.hints.time")
          }
        >
          <Input
            type="time"
            step={300}
            value={form.time}
            disabled={disabled}
            onChange={(event) => onChange({ time: event.target.value })}
            data-testid={`${idPrefix}-time`}
          />
        </Field>

        <Field
          label={t("propertyCleaning.fields.duration")}
          optional
          error={problems.duration}
          hint={t("propertyCleaning.hints.duration", {
            min: CLEANING_MIN_DURATION,
            max: CLEANING_MAX_DURATION,
            default: CLEANING_DEFAULT_DURATION,
          })}
        >
          <Input
            type="number"
            inputMode="numeric"
            min={CLEANING_MIN_DURATION}
            max={CLEANING_MAX_DURATION}
            step={5}
            value={form.duration}
            disabled={disabled}
            onChange={(event) => onChange({ duration: event.target.value })}
            data-testid={`${idPrefix}-duration`}
          />
        </Field>
      </div>

      <div className={cn("flex items-start justify-between gap-4")}>
        <div className="min-w-0 space-y-0.5">
          <label htmlFor={`${idPrefix}-active`} className="text-sm font-medium">
            {t("propertyCleaning.fields.active")}
          </label>
          <p className="text-sm text-foreground/70">
            {form.active
              ? t(flags.hostTaskAutomation ? "propertyCleaning.hints.activeOnAutomatic" : "propertyCleaning.hints.activeOn")
              : t(flags.hostTaskAutomation ? "propertyCleaning.hints.activeOffAutomatic" : "propertyCleaning.hints.activeOff")}
          </p>
        </div>
        <Switch
          id={`${idPrefix}-active`}
          checked={form.active}
          disabled={disabled}
          onCheckedChange={(active) => onChange({ active })}
          data-testid={`${idPrefix}-active`}
        />
      </div>
    </div>
  );
}
