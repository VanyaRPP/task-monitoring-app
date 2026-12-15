import { useEffect, useState } from 'react'
import { Tour, TourProps } from 'antd'

interface InvoiceTourProps {
  // Increment to start the tour, e.g. from a "?" button.
  // The tour never starts on its own.
  startSignal?: number
  onClose?: () => void
}

type CustomTourStep = TourProps['steps'][0] & {
  nextButtonProps?: { children: string }
  prevButtonProps?: { children: string }
}

// Highlights each field of the create-invoice form so a new user understands
// what every input is for and how to add a service. Starts only when the
// parent bumps `startSignal` (the "?" button).
const InvoiceTour: React.FC<InvoiceTourProps> = ({
  startSignal = 0,
  onClose,
}) => {
  const [tourVisible, setTourVisible] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)

  useEffect(() => {
    if (startSignal > 0) {
      setTourVisible(true)
      setCurrentStep(0)
    }
  }, [startSignal])

  const handleClose = () => {
    setTourVisible(false)
    onClose?.()
  }

  const getEl = (key: string): HTMLElement =>
    (document.querySelector(`[data-invoice-tour="${key}"]`) as HTMLElement) ||
    document.body

  const steps: CustomTourStep[] = [
    {
      title: 'Надавач послуг',
      description:
        'Хто виставляє рахунок — ваша організація/ОСББ. Оберіть наявного або створіть нового прямо тут.',
      target: () => getEl('domain'),
    },
    {
      title: 'Компанія (отримувач)',
      description:
        'Кому виставляється рахунок. Для нової компанії впишіть назву і пошту — вона з’явиться в рахунку як отримувач.',
      target: () => getEl('company'),
    },
    {
      title: 'Адреса та місяць',
      description:
        'Адреса — об’єкт, за яким нараховується оплата (необов’язково). Місяць — розрахунковий період рахунку.',
      target: () => getEl('address-month'),
    },
    {
      title: 'Тип оплати',
      description: (
        <div>
          <p>Дебет (Реалізація) — нарахування переліком послуг.</p>
          <p>Кредит (Оплата) — разова сума одним рядком.</p>
        </div>
      ),
      target: () => getEl('operation'),
    },
    {
      title: 'Послуги та сума',
      description:
        'Додайте послуги: оберіть з каталогу домену або «Власне», вкажіть назву, кількість і ціну — сума порахується автоматично (ціна × кількість).',
      target: () => getEl('amount'),
    },
    {
      title: 'Номер, валюта і дата',
      description:
        'Номер інвойса підставляється автоматично (можна змінити). Поруч — валюта й дата виставлення.',
      target: () => getEl('invoice-meta'),
    },
    {
      title: 'Готово',
      description: 'Натисніть «Додати», щоб зберегти рахунок.',
      target: () =>
        (document.querySelector('.ant-modal-footer') as HTMLElement) ||
        getEl('amount'),
    },
  ].map((step, index, arr) => ({
    ...step,
    nextButtonProps: {
      children: index === arr.length - 1 ? 'Зрозуміло' : 'Далі',
    },
    prevButtonProps: { children: 'Назад' },
  }))

  if (!tourVisible) {
    return null
  }

  return (
    <Tour
      open={tourVisible}
      onClose={handleClose}
      onFinish={handleClose}
      steps={steps}
      current={currentStep}
      onChange={setCurrentStep}
      zIndex={1100}
      mask={{ color: 'rgba(0, 0, 0, 0.45)' }}
      type="primary"
    />
  )
}

export default InvoiceTour
