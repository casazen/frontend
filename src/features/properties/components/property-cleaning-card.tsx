import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Banknote,
  BrushCleaning,
  CheckCircle2,
  CircleHelp,
  CircleOff,
  Clock,
  Loader2,
  Pencil,
  Timer,
  TriangleAlert,
  UserRound,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { IconFact, IconFacts, InfoCard } from "@/components/shared/calm";
import { ManualHint } from "@/components/shared/manual-hint";
import { StatusPill } from "@/components/shared/status/status-pill";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CleaningFlowNote } from "@/features/agents/places/cleaning-flow";
import { getHttpStatus, getProblemMessage } from "@/lib/api-errors";
import { useRoutines } from "@/queries/routines";
import {
  useSavePropertyCleaningSetup,
  usePropertyCleaningSetup,
} from "@/queries/property-cleaning";
import { useProperty } from "@/queries/use-properties";
import { useSuppliersByProperty } from "@/queries/use-service-requests";
import type { StatusTone } from "@/lib/status-dictionary";
import type { PropertyCleaningSetup } from "@/types";
import {
  CLEANING_CATEGORY,
  cleaningDtoOf,
  cleaningFormOf,
  cleaningProblems,
  cleaningRoutineStateOf,
  cleaningTimeSourceOf,
  formatCleaningPrice,
  supplierChoicesOf,
  toClock,
  type CleaningForm,
} from "../lib/property-cleaning-model";
import { AUTOMATIONS_PATH } from "../properties-paths";
import { PropertyCleaningFields } from "./property-cleaning-fields";

interface PropertyCleaningCardProps {
  propertyId: string;
}

/**
 * «Pulizie al check-out» of a property: the supplier who cleans when the guests of a stay leave, the price agreed in the currency of the property, the time and the length. It tells what the server
 * holds and nothing else: a read that fails is «we do not know», never the answer it gave before. A setup left over with a member of the staff is shown as one to redo with a supplier.
 */
export function PropertyCleaningCard({
  propertyId,
}: PropertyCleaningCardProps) {
  const { t, i18n } = useTranslation();
  const decimalSeparator = i18n.language.toLowerCase().startsWith("en")
    ? "."
    : ",";

  const query = usePropertyCleaningSetup(propertyId);
  const save = useSavePropertyCleaningSetup(propertyId);
  const record = useProperty(propertyId);
  const [form, setForm] = useState<CleaningForm | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const setup = query.isError ? undefined : query.data;
  const editing = form !== null;

  const suppliers = useSuppliersByProperty(
    editing ? propertyId : undefined,
    CLEANING_CATEGORY,
    { fresh: true },
  );
  const routines = useRoutines();

  const supplierChoices = useMemo(
    () =>
      supplierChoicesOf(
        [suppliers.isError ? [] : (suppliers.data?.items ?? [])],
        true,
      ),
    [suppliers.data, suppliers.isError],
  );

  const startEditing = (from: PropertyCleaningSetup) => {
    save.reset();
    setSaveError(null);
    setAttempted(false);
    setForm(cleaningFormOf(from, decimalSeparator));
  };

  const stopEditing = () => {
    save.reset();
    setSaveError(null);
    setForm(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || !setup || save.isPending) return;
    setAttempted(true);
    if (Object.keys(cleaningProblems(form)).length > 0) return;
    setSaveError(null);
    try {
      await save.mutateAsync(cleaningDtoOf(form, setup.currency));
      setForm(null);
      toast.success(t("propertyCleaning.saved"));
    } catch (error) {
      setSaveError(
        getProblemMessage(error, t) ?? t("propertyCleaning.saveError"),
      );
    }
  };

  const problems = form && attempted ? cleaningProblems(form) : {};
  const timeSource = setup
    ? cleaningTimeSourceOf(
        setup,
        record.data?.checkOutBy,
        !record.isError && record.data !== undefined,
      )
    : null;

  let body: React.ReactNode;
  if (query.isPending) {
    body = (
      <p
        className="flex items-center gap-2 text-sm text-muted-foreground"
        role="status"
        data-testid="property-cleaning-loading"
      >
        <Loader2
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
        {t("propertyCleaning.loading")}
      </p>
    );
  } else if (query.isError) {
    const status = getHttpStatus(query.error);
    body = (
      <Alert
        variant="danger"
        data-testid="property-cleaning-error"
        action={
          status === 404 || status === 403 ? undefined : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
            >
              {t("propertyCleaning.retry")}
            </Button>
          )
        }
      >
        {status === 404
          ? t("propertyCleaning.notFound")
          : status === 403
            ? t("propertyCleaning.forbidden")
            : t("propertyCleaning.loadError")}
      </Alert>
    );
  } else if (setup && form) {
    body = (
      <form
        className="space-y-4"
        onSubmit={(event) => void submit(event)}
        noValidate
        data-testid="property-cleaning-form"
      >
        {saveError ? (
          <Alert variant="danger" data-testid="property-cleaning-save-error">
            {saveError}
          </Alert>
        ) : null}
        <PropertyCleaningFields
          idPrefix="property-cleaning"
          form={form}
          onChange={(patch) =>
            setForm((current) => (current ? { ...current, ...patch } : current))
          }
          problems={problems}
          currency={setup.currency}
          suppliers={{
            state: suppliers.isError
              ? "error"
              : suppliers.isPending && editing
                ? "loading"
                : "ready",
            choices: supplierChoices,
            storedName: setup.supplierName,
            onRetry: () => void suppliers.refetch(),
          }}
          timeSource={timeSource}
          disabled={save.isPending}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            loading={save.isPending}
            data-testid="property-cleaning-save"
          >
            {t("propertyCleaning.save")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={stopEditing}
            disabled={save.isPending}
            data-testid="property-cleaning-cancel"
          >
            {t("propertyCleaning.cancel")}
          </Button>
        </div>
      </form>
    );
  } else if (setup) {
    const price =
      setup.priceCents === null
        ? null
        : formatCleaningPrice(setup.priceCents, setup.currency, i18n.language);
    body = !setup.configured ? (
      <div className="space-y-3" data-testid="property-cleaning-none">
        <p className="flex items-center gap-2 text-sm text-foreground/70">
          <UserRound aria-hidden="true" className="size-4 shrink-0" />
          {t("propertyCleaning.none")}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => startEditing(setup)}
          data-testid="property-cleaning-set"
        >
          {t("propertyCleaning.set")}
        </Button>
      </div>
    ) : setup.cleanerKind !== "Supplier" ? (
      <div className="space-y-3" data-testid="property-cleaning-legacy-staff">
        <Alert variant="warning">{t("propertyCleaning.legacyStaff")}</Alert>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => startEditing(setup)}
          data-testid="property-cleaning-set"
        >
          {t("propertyCleaning.chooseSupplier")}
        </Button>
      </div>
    ) : (
      <div className="space-y-3" data-testid="property-cleaning-summary">
        <IconFacts>
          <IconFact
            icon={UserRound}
            label={t("propertyCleaning.summary.cleaner")}
            data-testid="property-cleaning-cleaner"
          >
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="break-words">
                {setup.supplierName ??
                  t("propertyCleaning.summary.supplierUnknown")}
              </span>
              {setup.supplierIsTrusted ? (
                <Badge variant="secondary">
                  {t("propertyCleaning.summary.trusted")}
                </Badge>
              ) : null}
            </span>
          </IconFact>
        </IconFacts>
        <IconFacts layout="inline">
          <IconFact
            icon={Banknote}
            label={t("propertyCleaning.summary.price")}
            data-testid="property-cleaning-price"
          >
            {price ? price.text : t("propertyCleaning.summary.noPrice")}
          </IconFact>
          <IconFact
            icon={Clock}
            label={t("propertyCleaning.summary.time")}
            data-testid="property-cleaning-time"
          >
            {toClock(setup.effectiveStartTime)}
          </IconFact>
          <IconFact icon={Timer} label={t("propertyCleaning.summary.duration")}>
            {t("propertyCleaning.summary.minutes", {
              count: setup.effectiveDurationMinutes,
            })}
          </IconFact>
        </IconFacts>
      </div>
    );
  } else {
    body = null;
  }

  const routineState =
    routines.isError || routines.data === undefined
      ? undefined
      : cleaningRoutineStateOf(routines.data);
  const setupRuns = setup?.configured === true && setup.active;
  const routine:
    { tone: StatusTone; Icon: LucideIcon; key: string } | undefined =
    routineState === "on"
      ? setupRuns
        ? { tone: "success", Icon: Zap, key: "on" }
        : { tone: "warning", Icon: TriangleAlert, key: "onNoCleaner" }
      : routineState === "off"
        ? { tone: "warning", Icon: CircleOff, key: "off" }
        : routineState === "unknown"
          ? { tone: "neutral", Icon: CircleHelp, key: "unknown" }
          : undefined;
  const summarised = setup?.configured === true && !editing;

  return (
    <InfoCard
      icon={BrushCleaning}
      title={t("propertyCleaning.title")}
      hint={
        <ManualHint
          page="routine-ai-crm"
          anchor="creare-una-routine-da-un-modello"
          title={t("propertyCleaning.title")}
        >
          {t("propertyCleaning.description")}
        </ManualHint>
      }
      status={
        summarised && setup ? (
          setup.active ? (
            <StatusPill
              tone="success"
              icon={CheckCircle2}
              data-testid="property-cleaning-state"
            >
              {t("propertyCleaning.state.on")}
            </StatusPill>
          ) : (
            <StatusPill icon={CircleOff} data-testid="property-cleaning-state">
              {t("propertyCleaning.state.off")}
            </StatusPill>
          )
        ) : undefined
      }
      aside={
        summarised && setup ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11 text-primary-text"
            onClick={() => startEditing(setup)}
            title={t("propertyCleaning.edit")}
            data-testid="property-cleaning-edit"
          >
            <Pencil aria-hidden="true" className="size-4" />
            <span className="sr-only">{t("propertyCleaning.edit")}</span>
          </Button>
        ) : undefined
      }
      data-testid="property-cleaning-card"
    >
      {body}
      {setup && !editing && routine ? (
        <CleaningFlowNote>
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3"
            data-testid="property-cleaning-routine"
          >
            <StatusPill tone={routine.tone} icon={routine.Icon}>
              {t(`propertyCleaning.routine.${routine.key}`)}
            </StatusPill>
            <Link
              to={AUTOMATIONS_PATH}
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text underline underline-offset-4 md:min-h-0"
            >
              {t("propertyCleaning.routine.link")}
            </Link>
          </div>
        </CleaningFlowNote>
      ) : null}
    </InfoCard>
  );
}
