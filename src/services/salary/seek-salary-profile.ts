const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

export const setSeekSalaryExpectation = async (
  profileTabId: number,
  salary: number
): Promise<void> => {
  let editButtonClicked = false;
  let saveButtonClicked = false;

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const profileTab = await chrome.tabs.get(profileTabId);
    const hostname = profileTab.url ? new URL(profileTab.url).hostname : '';
    if (hostname === 'login.seek.com') {
      await chrome.tabs.update(profileTabId, { active: true });
      throw new Error(
        'Please sign in to SEEK manually with Google in the opened tab, then check salary again.'
      );
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: profileTabId },
      args: [salary, !editButtonClicked, saveButtonClicked],
      func: (expectedSalary: number, canOpenEditor: boolean, waitingForSave: boolean) => {
        const bodyText = document.body?.innerText ?? '';
        const amountText = bodyText.replace(/[^\d]/g, '');
        const shorthandAmount = new RegExp(`\\b${expectedSalary / 1000}\\s*k\\b`, 'i');
        const label = Array.from(
          document.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6,label,div,span,p')
        ).find(
          (element) =>
            element.innerText?.trim().toLowerCase() === 'salary expectation'
        );
        const salaryDialog = Array.from(
          document.querySelectorAll<HTMLElement>('[role="dialog"]')
        ).find((element) => /salary expectation/i.test(element.innerText ?? ''));

        let salarySection: HTMLElement | null = label ?? null;
        for (let depth = 0; salarySection && depth < 6; depth += 1) {
          if (salarySection.querySelector('input:not([type="hidden"]),textarea,select')) {
            break;
          }
          salarySection = salarySection.parentElement;
        }

        const editor =
          salaryDialog ??
          (salarySection?.querySelector('input:not([type="hidden"]),textarea,select')
            ? salarySection
            : null);

        if (waitingForSave) {
          const stillEditing = Boolean(
            editor?.querySelector('input:not([type="hidden"]),textarea,select')
          );
          return !stillEditing &&
            (amountText.includes(String(expectedSalary)) || shorthandAmount.test(bodyText))
            ? ('saved' as const)
            : ('waiting' as const);
        }

        if (!editor) {
          if (!canOpenEditor || !label) {
            return 'waiting' as const;
          }

          const editButton = Array.from(
            document.querySelectorAll<HTMLElement>('button,[role="button"]')
          ).find((button) =>
            /edit.*salary expectation|salary expectation.*edit/i.test(
              `${button.innerText} ${button.getAttribute('aria-label') ?? ''} ${button.title}`
            )
          );
          if (!editButton) {
            return 'waiting' as const;
          }

          editButton.click();
          return 'edit-opened' as const;
        }

        const setNativeValue = (
          input: HTMLInputElement | HTMLTextAreaElement,
          value: string
        ) => {
          const prototype =
            input instanceof HTMLTextAreaElement
              ? HTMLTextAreaElement.prototype
              : HTMLInputElement.prototype;
          const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
          setter?.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        };

        const inputs = Array.from(
          editor.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea')
        ).filter(
          (input) => input.type !== 'hidden' && input.getClientRects().length > 0
        );
        const describeInput = (input: HTMLInputElement | HTMLTextAreaElement) => {
          const parentText =
            input.closest('label,[role="group"],fieldset')?.textContent ?? '';
          return `${input.name} ${input.id} ${input.placeholder} ${input.getAttribute('aria-label') ?? ''} ${parentText}`;
        };
        const amountInput =
          inputs.find((input) => /salary|amount|expected/i.test(describeInput(input))) ??
          inputs.find((input) => input.type === 'text' || input.type === 'number');

        if (!amountInput) {
          return 'waiting' as const;
        }
        setNativeValue(
          amountInput,
          amountInput.type === 'number'
            ? String(expectedSalary)
            : expectedSalary.toLocaleString('en-AU')
        );

        const selects = Array.from(editor.querySelectorAll<HTMLSelectElement>('select'));
        const currencySelect =
          selects.find((select) =>
            /currency/i.test(
              `${select.name} ${select.id} ${select.getAttribute('aria-label') ?? ''}`
            )
          ) ??
          selects.find((select) =>
            Array.from(select.options).some((option) =>
              /aud|australian dollar/i.test(`${option.value} ${option.text}`)
            )
          );
        if (currencySelect) {
          const audOption = Array.from(currencySelect.options).find((option) =>
            /aud|australian dollar/i.test(`${option.value} ${option.text}`)
          );
          if (audOption) {
            currencySelect.value = audOption.value;
            currencySelect.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }

        const periodSelect =
          selects.find((select) =>
            /period|frequency|basis|interval/i.test(
              `${select.name} ${select.id} ${select.getAttribute('aria-label') ?? ''}`
            )
          ) ??
          selects.find((select) =>
            Array.from(select.options).some((option) =>
              /annual|yearly|per year|per annum/i.test(`${option.value} ${option.text}`)
            )
          );
        if (periodSelect) {
          const annualOption = Array.from(periodSelect.options).find((option) =>
            /annual|yearly|per year|per annum/i.test(`${option.value} ${option.text}`)
          );
          if (annualOption) {
            periodSelect.value = annualOption.value;
            periodSelect.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }

        const saveButton = Array.from(
          editor.querySelectorAll<HTMLButtonElement>('button,[role="button"]')
        ).find((button) =>
          /\bsave\b|\bupdate\b/i.test(button.innerText?.trim() ?? '')
        );
        if (!saveButton) {
          return 'waiting' as const;
        }

        saveButton.click();
        return 'saving' as const;
      },
    });

    const result = results[0]?.result ?? 'waiting';
    if (result === 'edit-opened') {
      editButtonClicked = true;
    } else if (result === 'saving') {
      saveButtonClicked = true;
    } else if (result === 'saved') {
      return;
    }
    await delay(400);
  }

  throw new Error(
    `Could not save an AUD ${salary.toLocaleString('en-AU')} salary expectation on SEEK.`
  );
};
