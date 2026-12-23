"use client";

import { Button, Modal } from "@components";
import { formatApiDate } from "@lib";
import ROCKET_ICON from "@public/images/rocket-icon.png";
import SUBSCRIPTION_ICON from "@public/images/subscription-icon-3d.png";
import { AlertTriangle, CircleX, Clock, Loader2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { usePaymentResult } from "./usePaymentResult";

const StatusIcon = ({
  tone,
  children,
}: {
  tone: "red" | "amber";
  children: ReactNode;
}) => (
  <div className="relative mb-8 pt-4">
    <div
      className={`absolute inset-0 rounded-full blur-xl opacity-60 ${
        tone === "red" ? "bg-red-100" : "bg-amber-100"
      }`}
    />
    <div
      className={`relative w-24 h-24 rounded-[32px] flex items-center justify-center shadow-lg ${
        tone === "red"
          ? "bg-red-500 shadow-red-200"
          : "bg-amber-500 shadow-amber-200"
      }`}
    >
      {children}
    </div>
  </div>
);

const Message = ({
  icon,
  kicker,
  kickerClass,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  kicker: string;
  kickerClass: string;
  title: string;
  text: ReactNode;
  children?: ReactNode;
}) => (
  <div className="flex flex-col items-center text-center p-10">
    {icon}
    <div className="space-y-2 mb-6">
      <span
        className={`font-extrabold text-sm tracking-widest uppercase block mb-1 ${kickerClass}`}
      >
        {kicker}
      </span>
      <h2 className="text-[28px] font-black text-[#0f172a] leading-tight">
        {title}
      </h2>
    </div>
    <p className="text-[#64748b] text-base leading-relaxed mb-8 max-w-[340px]">
      {text}
    </p>
    <div className="flex flex-col gap-3 w-full max-w-[280px]">{children}</div>
  </div>
);

export const PaymentResultModal = ({
  sessionId,
  onClose,
}: {
  sessionId: string | null;
  onClose: () => void;
}) => {
  const router = useRouter();
  const { state, checkAgain } = usePaymentResult(sessionId);

  const backToPlans = () => {
    onClose();
    router.push("/contributor/subscription");
  };

  const content = (() => {
    switch (state.kind) {
      case "checking":
        // No buttons while checking.
        return (
          <div className="text-center space-y-6 p-10">
            <Image
              src={SUBSCRIPTION_ICON}
              alt=""
              width={100}
              height={100}
              className="mx-auto"
            />
            <div className="space-y-2">
              <h2 className="text-2xl font-bold">Checking your payment...</h2>
              <p className="text-gray-600">
                This can take a few seconds. Please keep this page open.
              </p>
            </div>
            <div className="flex justify-center">
              <Loader2 className="size-16 animate-spin text-blue-main" />
            </div>
          </div>
        );

      case "active":
        return (
          <div className="flex flex-col items-center text-center">
            <div className="relative w-full">
              <div className="absolute top-0 left-0 w-full h-32 bg-blue-main/12" />
              <Image
                src={ROCKET_ICON}
                alt=""
                width={180}
                height={180}
                className="relative z-10 mx-auto -bottom-6 rotate-20"
              />
            </div>
            <div className="p-10 pt-0">
              <div className="space-y-2 mb-6">
                <span className="text-blue-main font-extrabold text-sm tracking-widest uppercase block mb-1">
                  Payment confirmed
                </span>
                <h2 className="text-[32px] font-black text-[#0f172a] leading-tight">
                  Your plan is active
                </h2>
              </div>
              <p className="text-[#64748b] text-base leading-relaxed mb-8 max-w-[340px]">
                <span className="text-blue-main font-bold">
                  {state.planName}
                </span>
                {state.endDate && (
                  <> is active until {formatApiDate(state.endDate)}.</>
                )}
              </p>
              <div className="flex flex-col gap-3 w-full max-w-[280px] mx-auto">
                <Button
                  intent="main2"
                  size="mainDefault"
                  onClick={() => {
                    onClose();
                    router.push("/contributor/juniors");
                  }}
                >
                  Assign seats
                </Button>
                <Button intent="main" size="mainDefault" onClick={onClose}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        );

      case "contactSupport":
        return (
          <Message
            icon={
              <StatusIcon tone="amber">
                <AlertTriangle className="text-white size-10" strokeWidth={3} />
              </StatusIcon>
            }
            kicker="Payment received"
            kickerClass="text-amber-600"
            title="Your plan isn't active yet"
            text="We received your payment. Please contact support to activate your plan."
          >
            <Button intent="main" size="mainDefault" onClick={backToPlans}>
              Back to plans
            </Button>
          </Message>
        );

      case "mismatch":
        // Don't offer to pay again.
        return (
          <Message
            icon={
              <StatusIcon tone="amber">
                <AlertTriangle className="text-white size-10" strokeWidth={3} />
              </StatusIcon>
            }
            kicker="Please contact support"
            kickerClass="text-amber-600"
            title="We need to check this payment"
            text="Your payment details didn't match our records. Please contact support. Don't pay again."
          >
            <Button intent="main" size="mainDefault" onClick={onClose}>
              Close
            </Button>
          </Message>
        );

      case "stripeDown":
        return (
          <Message
            icon={
              <StatusIcon tone="amber">
                <AlertTriangle className="text-white size-10" strokeWidth={3} />
              </StatusIcon>
            }
            kicker="Couldn't check"
            kickerClass="text-amber-600"
            title="We couldn't check your payment"
            text={
              <>
                The payment provider can&apos;t be reached right now.{" "}
                <b className="text-[#0f172a]">Don&apos;t pay again.</b>
              </>
            }
          >
            <Button
              intent="main2"
              size="mainDefault"
              onClick={() => void checkAgain()}
            >
              Check again
            </Button>
          </Message>
        );

      case "notConfirmed":
        return (
          <Message
            icon={
              <StatusIcon tone="amber">
                <Clock className="text-white size-10" strokeWidth={3} />
              </StatusIcon>
            }
            kicker="Still processing"
            kickerClass="text-amber-600"
            title="We haven't received your payment yet"
            text="If you completed the payment, it may still be processing. Check again in a moment."
          >
            <Button
              intent="main2"
              size="mainDefault"
              onClick={() => void checkAgain()}
            >
              Check again
            </Button>
            <Button intent="main" size="mainDefault" onClick={backToPlans}>
              Back to plans
            </Button>
          </Message>
        );

      case "notPaid":
        return (
          <Message
            icon={
              <StatusIcon tone="red">
                <CircleX className="text-white size-10" strokeWidth={3} />
              </StatusIcon>
            }
            kicker="Not paid"
            kickerClass="text-red-500"
            title="The payment wasn't completed"
            text="You haven't been charged. You can choose a plan again whenever you're ready."
          >
            <Button intent="main2" size="mainDefault" onClick={backToPlans}>
              Back to plans
            </Button>
          </Message>
        );

      case "error":
        return (
          <Message
            icon={
              <StatusIcon tone="red">
                <CircleX className="text-white size-10" strokeWidth={3} />
              </StatusIcon>
            }
            kicker="Something went wrong"
            kickerClass="text-red-500"
            title="We couldn't check your payment"
            text={state.message}
          >
            <Button intent="main" size="mainDefault" onClick={backToPlans}>
              Back to plans
            </Button>
          </Message>
        );
    }
  })();

  return (
    <Modal
      panelClassName="rounded-2xl max-w-md p-0 overflow-hidden"
      onClose={() => {
        // Closing while checking is allowed; the plan is re-read from the API.
        onClose();
      }}
    >
      {content}
    </Modal>
  );
};
