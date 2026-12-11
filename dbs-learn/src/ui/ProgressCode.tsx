import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { decode, encode, type CodeFormat } from '../app/progressCode'

/**
 * Shows the learner's progress code and takes one back. Restoring adds the code's lessons and
 * practicals to what this browser already has; it never removes anything.
 */
export function ProgressCode({ format, finished, onRestore }: { format: CodeFormat; finished: string[]; onRestore: (ids: string[]) => void }) {
  const [text, setText] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const code = encode(format, finished)
  const restore = () => {
    const r = decode(format, text)
    if ('error' in r) return setMessage({ ok: false, text: r.error })
    const added = r.ids.filter((id) => !finished.includes(id))
    if (!added.length) return setMessage({ ok: true, text: 'Nothing to add: this browser already has everything in that code.' })
    onRestore(r.ids)
    setText('')
    setMessage({ ok: true, text: `Restored ${added.length} item${added.length === 1 ? '' : 's'} from your code.` })
  }
  return (
    <div className="progress-code">
      <div className="progress-code-head">
        <KeyRound size={15} /> Progress code
      </div>
      <output className="progress-code-value" aria-label="Your progress code">
        {code}
      </output>
      <small>It holds your finished lessons and practicals. Write it down or take a screenshot. If this browser forgets your progress (a private window, cleared data, or a work network that opens sites in an isolated browser), type the code back in here.</small>
      <form
        className="progress-code-form"
        onSubmit={(e) => {
          e.preventDefault()
          restore()
        }}
      >
        <input aria-label="Progress code to restore" placeholder={format.prefix + '-…'} autoCapitalize="characters" autoComplete="off" spellCheck={false} value={text} onChange={(e) => (setText(e.target.value), setMessage(null))} />
        <button className="btn" type="submit" disabled={!text.trim()}>
          Restore
        </button>
      </form>
      {message && (
        <p role="status" className={'status' + (message.ok ? '' : ' warn')}>
          {message.text}
        </p>
      )}
    </div>
  )
}
