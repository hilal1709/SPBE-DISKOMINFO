"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { ArrowLeft01Icon, ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { Aside } from "@/app/login/login-form";
import { EmptyState } from "@/components/blocks/empty-state";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/icon";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";
import { WordStagger } from "@/components/motion/word-stagger";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { OpdOption } from "@/lib/pengguna/repo";
import { confirmRegistration, register, type RegistrationResult } from "./actions";

export function RegistrationForm({ opds }: { opds: OpdOption[] }) {
  const details = useRef<HTMLFormElement>(null);
  const [challenge, setChallenge] = useState<{ id: string; email: string }>();
  const [result, setResult] = useState<RegistrationResult>({});
  const [pending, start] = useTransition();
  const [visible, setVisible] = useState(false);
  const [resent, setResent] = useState(false);

  function submit(code?: string) {
    const data = new FormData(details.current!);
    setResent(false);
    start(async () => {
      try {
        const next = challenge && code !== undefined
          ? await confirmRegistration({ id: challenge.id, code })
          : await register(data);
        if (next.id && next.email) {
          setVisible(false);
          setResent(!!challenge);
          setChallenge({ id: next.id, email: next.email });
        }
        setResult(next);
      } catch {
        setResult({ error: "Koneksi terputus. Periksa jaringan Anda dan coba lagi." });
      }
    });
  }

  function field(name: string, label: string, props: React.ComponentProps<"input">, wide = false) {
    const error = result.fields?.[name];
    const input = { ...props, id: name, name, required: name !== "nip", "aria-invalid": !!error, "aria-describedby": error ? name + "-error" : undefined };
    return (
      <Field className={wide ? "sm:col-span-2" : undefined}>
        <FieldLabel htmlFor={name}>{label}</FieldLabel>
        {name === "password" ? (
          <InputGroup className="h-11">
            <InputGroupInput {...input} />
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label={visible ? "Sembunyikan sandi" : "Tampilkan sandi"} onClick={() => setVisible(!visible)}>
                <Icon icon={visible ? ViewOffSlashIcon : ViewIcon} size={16} />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        ) : <Input {...input} className="h-11" />}
        <FieldError id={name + "-error"}>{error}</FieldError>
      </Field>
    );
  }

  return (
    <main className="grid min-h-svh lg:grid-cols-[1fr_1.15fr]">
      <Aside />
      <section className="flex min-w-0 flex-col bg-brand-sky/10 px-4 py-6 sm:p-8">
        <Button variant="ghost" asChild className="-ml-2 self-start">
          <Link href="/login"><Icon icon={ArrowLeft01Icon} size={16} />Kembali ke login</Link>
        </Button>
        <Reveal className="m-auto w-full max-w-xl py-6">
          <div data-reveal className="mb-5 lg:hidden"><Logo /></div>
          <SpotlightCard data-reveal className="gap-0 p-5 shadow-raised sm:p-8">
            {result.submitted ? (
              <div role="status">
                <EmptyState illustration="success" title="Menunggu persetujuan Superadmin" description="Email Anda sudah terverifikasi. Kami akan mengirim hasil peninjauan ke email Anda.">
                  <Button asChild><Link href="/login">Kembali ke login</Link></Button>
                </EmptyState>
              </div>
            ) : (
              <div className="relative">
                <WordStagger as="h1" text={challenge ? "Verifikasi email" : "Daftar akun CMS"} className="text-2xl font-bold tracking-tight" />
                <p className="mt-2 text-sm text-muted-foreground" aria-live="polite" id="registration-info">
                  {challenge ? <>Masukkan kode yang dikirim ke <strong className="wrap-anywhere text-foreground">{challenge.email}</strong>. Kode berlaku 10 menit.</>
                    : "Verifikasi email Anda, lalu tunggu persetujuan Superadmin sebelum masuk."}
                </p>
                {result.error && <Alert className="mt-4" variant="destructive"><AlertDescription>{result.error}</AlertDescription></Alert>}
                <form ref={details} hidden={!!challenge} onSubmit={(e) => { e.preventDefault(); submit(); }}>
                  <fieldset disabled={pending} className="mt-6 grid min-w-0 gap-x-4 gap-y-4 sm:grid-cols-2">
                    {field("name", "Nama lengkap", { autoComplete: "name", maxLength: 120 })}
                    {field("nip", "NIP (opsional)", { inputMode: "numeric", maxLength: 18, placeholder: "18 digit" })}
                    {field("email", "Email", { type: "email", autoComplete: "email", maxLength: 254 })}
                    {field("phone", "Nomor WhatsApp", { type: "tel", autoComplete: "tel", placeholder: "08…", maxLength: 30 })}
                    <Field className="sm:col-span-2">
                      <FieldLabel htmlFor="opdId">Perangkat Daerah</FieldLabel>
                      <Select name="opdId" required>
                        <SelectTrigger id="opdId" aria-invalid={!!result.fields?.opdId} className="min-h-11 w-full"><SelectValue placeholder="Pilih Perangkat Daerah" /></SelectTrigger>
                        <SelectContent position="popper" className="max-w-[var(--radix-select-trigger-width)]">
                          {opds.map((o) => <SelectItem value={o.id} key={o.id}>{o.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FieldError>{result.fields?.opdId}</FieldError>
                    </Field>
                    {field("jobTitle", "Jabatan", { autoComplete: "organization-title", maxLength: 120 }, true)}
                    {field("password", "Kata sandi", { type: visible ? "text" : "password", autoComplete: "new-password", minLength: 12 })}
                    {field("confirm", "Ulangi kata sandi", { type: visible ? "text" : "password", autoComplete: "new-password", minLength: 12 })}
                    <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">Gunakan minimal 12 karakter dengan huruf dan angka. Hindari nama dan alamat email Anda.</p>
                    <Button type="submit" loading={pending} className="h-11 sm:col-span-2">Kirim kode verifikasi</Button>
                  </fieldset>
                </form>
                {challenge && (
                  <form key={challenge.id} className="mt-6 grid gap-4" onSubmit={(e) => {
                    e.preventDefault();
                    submit(String(new FormData(e.currentTarget).get("code") ?? ""));
                  }}>
                    {resent && <p role="status" className="text-sm text-muted-foreground">Kode baru sudah dikirim. Gunakan kode terakhir.</p>}
                    <Field>
                      <FieldLabel htmlFor="code">Kode verifikasi 6 digit</FieldLabel>
                      <Input id="code" name="code" required autoComplete="one-time-code" inputMode="numeric" maxLength={6} pattern="[0-9]{6}"
                        aria-describedby="registration-info" className="h-12 text-center text-xl font-semibold tracking-[0.35em] tabular-nums md:text-xl" />
                    </Field>
                    <Button type="submit" loading={pending} className="h-11">Verifikasi dan ajukan akun</Button>
                    <div className="flex flex-wrap justify-between">
                      <Button type="button" variant="ghost" disabled={pending} onClick={() => { setChallenge(undefined); setResult({}); }}>Ubah data</Button>
                      <Button type="button" variant="link" disabled={pending} onClick={() => submit()}>Kirim ulang kode</Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </SpotlightCard>
        </Reveal>
      </section>
    </main>
  );
}
