import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button, IconButton, Input, Modal, Switch, useConfirm, useToast } from "hzero"
import { Check, Plus, Trash2 } from "lucide-react"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import { TAG_COLORS } from "./formsShared"
import { TagChip } from "./TagChip"

const ColorPicker = ({ value, onChange }) => (
  <div style={{ display: "flex", gap: "var(--spacing-1-5)", flexWrap: "wrap" }} role="radiogroup" aria-label="Colour">
    {TAG_COLORS.map((color) => (
      <button
        key={color}
        type="button"
        role="radio"
        aria-checked={value === color}
        aria-label={color}
        className="fm-tag"
        data-color={color}
        onClick={() => onChange(color)}
        style={{ width: 28, height: 28, padding: 0, justifyContent: "center", cursor: "pointer" }}
      >
        {value === color ? <Check size={14} strokeWidth={3} /> : <span className="fm-tag-dot" />}
      </button>
    ))}
  </div>
)

const TagRow = ({ formId, tag, count }) => {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const confirm = useConfirm()
  const [name, setName] = useState(tag.name)
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.forms.all })

  const update = useMutation({
    mutationFn: (patch) => formsApi.updateTag(formId, tag._id, patch),
    onSuccess: refresh,
    onError: (error) => {
      setName(tag.name)
      toast.error(error?.message || "Could not update the tag")
    },
  })
  const remove = useMutation({
    mutationFn: () => formsApi.removeTag(formId, tag._id),
    onSuccess: () => {
      refresh()
      toast.success("Tag deleted")
    },
    onError: (error) => toast.error(error?.message || "Could not delete the tag"),
  })

  const saveName = () => {
    const next = name.trim()
    if (!next) return setName(tag.name)
    if (next !== tag.name) update.mutate({ name: next })
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-3)", padding: "var(--spacing-4)", border: "var(--border-1) solid var(--color-border-primary)", borderRadius: "var(--radius-lg)" }}>
      <div style={{ display: "flex", gap: "var(--spacing-3)", alignItems: "center", flexWrap: "wrap" }}>
        <TagChip tag={{ ...tag, name: name || tag.name }} count={count} />
        <div style={{ flex: "1 1 180px" }}>
          <Input size="sm" value={name} maxLength={40} aria-label="Tag name" onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        </div>
        <IconButton
          size="small"
          variant="ghost"
          ariaLabel={`Delete ${tag.name}`}
          isLoading={remove.isPending}
          icon={<Trash2 size={16} />}
          onClick={async () => {
            const ok = await confirm({
              title: `Delete “${tag.name}”?`,
              message: count ? `It is removed from ${count} response${count === 1 ? "" : "s"}. This can't be undone.` : "No responses have this tag.",
              confirmText: "Delete tag",
              isDestructive: true,
            })
            if (ok) remove.mutate()
          }}
        />
      </div>
      <ColorPicker value={tag.color} onChange={(color) => update.mutate({ color })} />
      <div style={{ display: "flex", gap: "var(--spacing-5)", flexWrap: "wrap" }}>
        <Switch size="small" label="Add to new responses" checked={Boolean(tag.applyOnSubmit)} onChange={(e) => update.mutate({ applyOnSubmit: e.target.checked })} />
        <Switch size="small" label="Student can see it" checked={Boolean(tag.visibleToStudent)} onChange={(e) => update.mutate({ visibleToStudent: e.target.checked })} />
      </div>
    </div>
  )
}

/**
 * Manage a form's tags: rename, recolour, auto-apply on submit, show to the
 * student, delete. Each change saves straight away.
 */
const TagsManagerModal = ({ form, onClose }) => {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [name, setName] = useState("")
  const [color, setColor] = useState("violet")
  const tags = form.tags || []

  const add = useMutation({
    mutationFn: () => formsApi.addTag(form._id, { name: name.trim(), color }),
    onSuccess: () => {
      setName("")
      queryClient.invalidateQueries({ queryKey: queryKeys.forms.all })
      toast.success("Tag added")
    },
    onError: (error) => toast.error(error?.message || "Could not add the tag"),
  })

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Tags"
      description="Internal labels to track responses (e.g. In process, Approved). Students don't see a tag unless you turn that on."
      size="lg"
      footer={
        <Button variant="ghost" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-3)" }}>
        {tags.map((tag) => (
          <TagRow key={tag._id} formId={form._id} tag={tag} count={form.tagCounts?.[tag._id] || 0} />
        ))}
        {tags.length === 0 && <p className="fm-help">No tags yet.</p>}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) add.mutate()
          }}
          style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-3)", padding: "var(--spacing-4)", borderRadius: "var(--radius-lg)", background: "var(--color-bg-secondary)" }}
        >
          <div style={{ fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-heading)" }}>New tag</div>
          <div style={{ display: "flex", gap: "var(--spacing-2)", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 200px" }}>
              <Input size="sm" value={name} maxLength={40} placeholder="e.g. Rejected, Needs correction, Paid" onChange={(e) => setName(e.target.value)} />
            </div>
            <Button type="submit" size="sm" disabled={!name.trim() || tags.length >= 20} loading={add.isPending}>
              <Plus size={14} /> Add tag
            </Button>
          </div>
          <ColorPicker value={color} onChange={setColor} />
        </form>
      </div>
    </Modal>
  )
}

export default TagsManagerModal
