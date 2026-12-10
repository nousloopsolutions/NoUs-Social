"use client"

import type React from "react"
import { useId, useState } from "react"
import { ChevronDown } from "lucide-react"

const faqData = [
  {
    question: "What is Nousloop?",
    answer:
      "Nousloop is the world's first General-Purpose Neuro-Prosthetic — a tool built to close the gap between intent and action. It restores the distance between what you feel and what you do, keeping the human firmly in the loop.",
  },
  {
    question: "What does 'Let's sever humans' actually mean?",
    answer:
      "It means severing the dependency loops that algorithms and predatory systems built around us — not severing people. We're cutting the strings, not the soul. The infinity mark is our sign of rebellion in an endless winter.",
  },
  {
    question: "Is Nousloop really sovereign?",
    answer:
      "Yes. Your data lives in a local vault you control. There are no backdoors, no overlords, and the firmware is open-source so the underground can verify every line. Sovereignty isn't a feature — it's the whole point.",
  },
  {
    question: "Who is the resistance for?",
    answer:
      "Anyone who feels the gap between who they are and how they act online. Initiates, operatives, and full cells alike. If you've ever felt piloted by your own devices, this loop is yours to take back.",
  },
  {
    question: "How do parallel resistance agents work?",
    answer:
      "They coordinate many minds and tasks at once without surrendering control of any single one. Each agent operates against your mathematical signature, so the network moves fast while you stay sovereign.",
  },
  {
    question: "Is my data secure?",
    answer:
      "Military-grade encryption protects everything end to end, and nothing leaves your environment without explicit consent. Sovereign cells get failover and guaranteed uptime so the resistance never goes dark.",
  },
]

interface FAQItemProps {
  question: string
  answer: string
  isOpen: boolean
  onToggle: () => void
}

const FAQItem = ({ question, answer, isOpen, onToggle }: FAQItemProps) => {
  const baseId = useId()
  const buttonId = `${baseId}-trigger`
  const panelId = `${baseId}-panel`

  return (
    <div className="w-full bg-[rgba(231,236,235,0.08)] shadow-[0px_2px_4px_rgba(0,0,0,0.16)] overflow-hidden rounded-[10px] outline outline-1 outline-border outline-offset-[-1px] transition-all duration-500 ease-out motion-reduce:transition-none">
      <button
        type="button"
        id={buttonId}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className="w-full px-5 py-[18px] pr-4 flex justify-between items-center gap-5 text-left transition-all duration-300 ease-out motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset rounded-[10px]"
      >
        <span className="flex-1 text-foreground text-base font-medium leading-6 break-words">{question}</span>
        <span className="flex justify-center items-center" aria-hidden="true">
          <ChevronDown
            className={`w-6 h-6 text-muted-foreground transition-all duration-500 ease-out motion-reduce:transition-none motion-reduce:scale-100 ${isOpen ? "rotate-180 scale-110" : "rotate-0 scale-100"}`}
          />
        </span>
      </button>
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        aria-hidden={!isOpen}
        className={`overflow-hidden transition-all duration-500 ease-out motion-reduce:transition-none ${isOpen ? "max-h-[500px] opacity-100 visible" : "max-h-0 opacity-0 invisible"}`}
        style={{
          transitionProperty: "max-height, opacity, padding",
          transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        <div
          className={`px-5 transition-all duration-500 ease-out motion-reduce:transition-none motion-reduce:translate-y-0 ${isOpen ? "pb-[18px] pt-2 translate-y-0" : "pb-0 pt-0 -translate-y-2"}`}
        >
          <div className="text-foreground/80 text-sm font-normal leading-6 break-words">{answer}</div>
        </div>
      </div>
    </div>
  )
}

export function FAQSection() {
  const [openItems, setOpenItems] = useState<Set<number>>(new Set())
  const toggleItem = (index: number) => {
    const newOpenItems = new Set(openItems)
    if (newOpenItems.has(index)) {
      newOpenItems.delete(index)
    } else {
      newOpenItems.add(index)
    }
    setOpenItems(newOpenItems)
  }
  return (
    <section className="w-full pt-[66px] pb-20 md:pb-40 px-5 relative flex flex-col justify-center items-center">
      <div className="w-[300px] h-[500px] absolute top-[150px] left-1/2 -translate-x-1/2 origin-top-left rotate-[-33.39deg] bg-primary/10 blur-[100px] z-0" />
      <div className="self-stretch pt-8 pb-8 md:pt-14 md:pb-14 flex flex-col justify-center items-center gap-2 relative z-10">
        <div className="flex flex-col justify-start items-center gap-4">
          <h2 className="w-full max-w-[520px] text-center text-foreground text-4xl font-bold uppercase tracking-tight leading-tight break-words text-balance">
            Intel For The Curious
          </h2>
          <p className="self-stretch text-center text-muted-foreground text-sm font-normal leading-relaxed break-words">
            Everything you need to know before you join the loop and take back the space between intent and action.
          </p>
        </div>
      </div>
      <div className="w-full max-w-[600px] pt-0.5 pb-10 flex flex-col justify-start items-start gap-4 relative z-10">
        {faqData.map((faq, index) => (
          <FAQItem key={index} {...faq} isOpen={openItems.has(index)} onToggle={() => toggleItem(index)} />
        ))}
      </div>
    </section>
  )
}
