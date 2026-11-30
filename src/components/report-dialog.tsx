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
  { id: "not_as_described", label: "和标题描述不符" },
  { id: "suspected_fraud", label: "疑似跑路或欺诈" },
  { id: "stale_or_oos", label: "价格或库存过期" },
  { id: "wrong_price", label: "标价和原站不一致" },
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
      if (!res.ok) throw new Error(body?.error?.message || "没有提交成功");
      toast.success("已记下。当前只存在本机示例文件里，不会自动下架。");
      setDetail("");
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "没有提交成功");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="xs" />}>
        <FlagIcon className="size-3" aria-hidden="true" />
        举报
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>标记这条示例</DialogTitle>
          <DialogDescription>针对「{title}」。不要填写密码、验证码、Cookie 或登录态。正式环境里，这个接口留给人工复核。</DialogDescription>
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
            <Label htmlFor={`detail-${targetId}`}>发生了什么</Label>
            <Textarea id={`detail-${targetId}`} value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="写清和原站不一致的地方。至少 4 个字。" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={pending}>{pending ? "提交中" : "提交反馈"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
