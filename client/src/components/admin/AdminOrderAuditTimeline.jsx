import {
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  FileText,
  History,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  UserRound,
  XCircle,
} from "lucide-react";

import {
  useMemo,
} from "react";

function formatDate(value) {
  if (!value) {
    return "Date unavailable";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(date);
}

function normalizeText(value) {
  return String(
    value || ""
  )
    .trim()
    .toLowerCase();
}

function getActorName(actor) {
  if (!actor) {
    return "System";
  }

  if (
    typeof actor === "string"
  ) {
    return actor;
  }

  return (
    actor.name ||
    actor.email ||
    actor.fullName ||
    "Administrator"
  );
}

function getPaymentIcon(
  status
) {
  const normalizedStatus =
    normalizeText(status);

  if (
    normalizedStatus ===
    "paid"
  ) {
    return CheckCircle2;
  }

  if (
    normalizedStatus ===
    "failed"
  ) {
    return XCircle;
  }

  if (
    normalizedStatus ===
    "refunded"
  ) {
    return RotateCcw;
  }

  return CircleDollarSign;
}

function getPaymentIconClasses(
  status
) {
  const normalizedStatus =
    normalizeText(status);

  if (
    normalizedStatus ===
    "paid"
  ) {
    return "bg-emerald-100 text-emerald-700";
  }

  if (
    normalizedStatus ===
    "failed"
  ) {
    return "bg-red-100 text-red-700";
  }

  if (
    normalizedStatus ===
    "refunded"
  ) {
    return "bg-purple-100 text-purple-700";
  }

  if (
    normalizedStatus ===
    "pending"
  ) {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-neutral-100 text-neutral-700";
}

function getOrderIconClasses(
  status
) {
  const normalizedStatus =
    normalizeText(status);

  if (
    normalizedStatus ===
    "delivered"
  ) {
    return "bg-emerald-100 text-emerald-700";
  }

  if (
    normalizedStatus ===
    "cancelled"
  ) {
    return "bg-red-100 text-red-700";
  }

  if (
    normalizedStatus ===
    "returned"
  ) {
    return "bg-orange-100 text-orange-700";
  }

  if (
    normalizedStatus ===
    "shipped"
  ) {
    return "bg-violet-100 text-violet-700";
  }

  return "bg-blue-100 text-blue-700";
}

function createOrderEvents(
  order
) {
  const history =
    Array.isArray(
      order?.statusHistory
    )
      ? order.statusHistory
      : [];

  return history.map(
    (
      entry,
      index
    ) => ({
      id:
        entry._id ||
        `order-${index}`,

      type:
        "order",

      title:
        `Order ${
          entry.status ||
          "status updated"
        }`,

      status:
        entry.status ||
        "",

      note:
        entry.note ||
        "Order status updated.",

      actor:
        getActorName(
          entry.changedBy
        ),

      date:
        entry.changedAt ||
        entry.createdAt ||
        order.updatedAt,

      transactionId:
        "",

      invoiceNumber:
        "",
    })
  );
}

function createPaymentEvents(
  order
) {
  const history =
    Array.isArray(
      order?.paymentHistory
    )
      ? order.paymentHistory
      : [];

  return history.map(
    (
      entry,
      index
    ) => {
      const status =
        entry.status ||
        entry.paymentStatus ||
        "updated";

      return {
        id:
          entry._id ||
          `payment-${index}`,

        type:
          "payment",

        title:
          `Payment ${status}`,

        status,

        note:
          entry.note ||
          entry.reason ||
          "Payment information updated.",

        actor:
          getActorName(
            entry.changedBy ||
            entry.updatedBy
          ),

        date:
          entry.changedAt ||
          entry.createdAt ||
          entry.updatedAt,

        transactionId:
          entry.transactionId ||
          entry.referenceId ||
          "",

        invoiceNumber:
          "",
      };
    }
  );
}

function createInvoiceEvents(
  order
) {
  const events = [];

  const invoice =
    order?.invoice;

  if (
    invoice?.invoiceNumber
  ) {
    events.push({
      id:
        `invoice-${invoice.invoiceNumber}`,

      type:
        "invoice",

      title:
        invoice.status ===
        "void"
          ? "Invoice voided"
          : "Invoice issued",

      status:
        invoice.status ||
        "issued",

      note:
        invoice.notes ||
        "Professional invoice generated.",

      actor:
        getActorName(
          invoice.issuedBy ||
          invoice.createdBy
        ),

      date:
        invoice.issuedAt ||
        invoice.createdAt ||
        order.updatedAt,

      transactionId:
        "",

      invoiceNumber:
        invoice.invoiceNumber,
    });
  }

  const invoiceHistory =
    Array.isArray(
      order?.invoiceHistory
    )
      ? order.invoiceHistory
      : [];

  invoiceHistory.forEach(
    (
      entry,
      index
    ) => {
      const duplicate =
        events.some(
          (event) =>
            event.invoiceNumber ===
              entry.invoiceNumber &&
            String(
              event.date
            ) ===
              String(
                entry.changedAt ||
                entry.createdAt
              )
        );

      if (duplicate) {
        return;
      }

      events.push({
        id:
          entry._id ||
          `invoice-history-${index}`,

        type:
          "invoice",

        title:
          entry.action ===
          "void"
            ? "Invoice voided"
            : "Invoice updated",

        status:
          entry.action ||
          entry.status ||
          "updated",

        note:
          entry.note ||
          "Invoice information updated.",

        actor:
          getActorName(
            entry.changedBy
          ),

        date:
          entry.changedAt ||
          entry.createdAt,

        transactionId:
          "",

        invoiceNumber:
          entry.invoiceNumber ||
          invoice?.invoiceNumber ||
          "",
      });
    }
  );

  return events;
}

function AdminOrderAuditTimeline({
  order,
}) {
  const events =
    useMemo(() => {
      const combined = [
        ...createOrderEvents(
          order
        ),

        ...createPaymentEvents(
          order
        ),

        ...createInvoiceEvents(
          order
        ),
      ];

      return combined.sort(
        (
          first,
          second
        ) => {
          const firstDate =
            new Date(
              first.date ||
              0
            ).getTime();

          const secondDate =
            new Date(
              second.date ||
              0
            ).getTime();

          return (
            secondDate -
            firstDate
          );
        }
      );
    }, [order]);

  return (
    <section className="border border-neutral-200 bg-white p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <History className="text-amber-700" />

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-700">
            Audit trail
          </p>

          <h2 className="mt-1 font-serif text-2xl">
            Payment and Invoice History
          </h2>
        </div>
      </div>

      {events.length ===
      0 ? (
        <div className="mt-7 border border-neutral-200 bg-neutral-50 p-6 text-center">
          <Clock3 className="mx-auto text-neutral-400" />

          <p className="mt-3 text-sm text-neutral-600">
            No payment or invoice history is available for this order yet.
          </p>
        </div>
      ) : (
        <div className="mt-8">
          {events.map(
            (
              event,
              index
            ) => {
              let Icon =
                PackageCheck;

              let iconClasses =
                getOrderIconClasses(
                  event.status
                );

              if (
                event.type ===
                "payment"
              ) {
                Icon =
                  getPaymentIcon(
                    event.status
                  );

                iconClasses =
                  getPaymentIconClasses(
                    event.status
                  );
              }

              if (
                event.type ===
                "invoice"
              ) {
                Icon =
                  event.status ===
                  "void"
                    ? FileText
                    : ReceiptText;

                iconClasses =
                  event.status ===
                  "void"
                    ? "bg-red-100 text-red-700"
                    : "bg-amber-100 text-amber-700";
              }

              return (
                <article
                  key={
                    event.id
                  }
                  className="relative flex gap-5 pb-8 last:pb-0"
                >
                  {index <
                    events.length -
                      1 && (
                    <div className="absolute left-[21px] top-11 h-[calc(100%-34px)] w-px bg-neutral-200" />
                  )}

                  <div
                    className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${iconClasses}`}
                  >
                    <Icon
                      size={19}
                    />
                  </div>

                  <div className="min-w-0 flex-1 border-b border-neutral-100 pb-7 last:border-b-0">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div>
                        <p className="font-bold capitalize text-neutral-950">
                          {
                            event.title
                          }
                        </p>

                        <p className="mt-2 text-sm leading-6 text-neutral-600">
                          {
                            event.note
                          }
                        </p>
                      </div>

                      <time className="shrink-0 text-xs text-neutral-500">
                        {formatDate(
                          event.date
                        )}
                      </time>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3 text-xs">
                      <span className="inline-flex items-center gap-2 border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-600">
                        <UserRound
                          size={14}
                        />

                        {
                          event.actor
                        }
                      </span>

                      {event.transactionId && (
                        <span className="border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-600">
                          Transaction:{" "}
                          {
                            event.transactionId
                          }
                        </span>
                      )}

                      {event.invoiceNumber && (
                        <span className="border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
                          Invoice:{" "}
                          {
                            event.invoiceNumber
                          }
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            }
          )}
        </div>
      )}
    </section>
  );
}

export default AdminOrderAuditTimeline;