"use client";

import { FlagIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ReportReason, ReportTarget } from "@/lib/types";

const REASONS: Array<{ id: ReportReason; label: string }> = [
  { id: "not_as_described", label: "与标题不符" },
  { id: "suspected_fraud", label: "疑似异常或跑路" },
  { id: "stale_or_oos", label: "价格或库存过期" },
  { id: "wrong_price", label: "与原站标价不符" },
  { id: "other", label: "其他" },
];

export function ReportDialog({
  targetType,
  targetId,
  title,
}: {
  targetType: ReportTarget;
  targetId: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("not_as_described");
  const [detail, setDetail] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    try {
      const res = await fetch("/api/v1/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, detail }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message || "提交失败");
      toast.success("已提交反馈");
      setDetail("");
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "提交失败");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="xs" className="text-muted-foreground hover:text-foreground" />}>
        <FlagIcon className="size-3" aria-hidden="true" />
        反馈
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>反馈异常报价</DialogTitle>
          <DialogDescription>「{title}」· 请勿填写密码、验证码或登录态。</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor={`reason-${targetId}`}>原因</Label>
            <select
              id={`reason-${targetId}`}
              className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
              value={reason}
              onChange={(event) => setReason(event.target.value as ReportReason)}
            >
              {REASONS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`detail-${targetId}`}>说明</Label>
            <Textarea id={`detail-${targetId}`} value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="简述与原站不一致之处（至少 4 字）" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={pending}>{pending ? "提交中…" : "提交"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
