'use strict';
const languages = window.pcbLanguages;
let activeLanguage;
function t(key, values = {}) {
  const message = languages[activeLanguage].messages[key] ?? languages.en.messages[key];
  return message.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
}
function setLanguage(code) {
  activeLanguage = Object.hasOwn(languages, code) ? code : 'en';
  document.documentElement.lang = activeLanguage;
  document.getElementById('language').value = activeLanguage;
  for (const [attribute,target] of [['data-text','textContent'],['data-placeholder','placeholder'],['data-aria-label','aria-label']]) {
    for (const element of document.querySelectorAll('['+attribute+']')) {
      const text = t(element.getAttribute(attribute));
      if (target === 'textContent') element.textContent = text;
      else element.setAttribute(target,text);
    }
  }
}
for (const [code, language] of Object.entries(languages)) {
  document.getElementById('language').add(new Option(language.name,code));
}
setLanguage(navigator.language.split('-')[0]);
