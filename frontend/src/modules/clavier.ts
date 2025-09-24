// Module clavier virtuel AZERTY mobile avec MAJ et switch numérique/spéciaux
export type KeyboardOptions = {
  input: HTMLInputElement;
  container: HTMLElement;
  envoyerBtn?: HTMLButtonElement;
};

let isMaj = true;
let isSpecial = false;

export function createVirtualKeyboard({
  input,
  container,
  envoyerBtn,
}: KeyboardOptions) {
  function renderKeyboard() {
    container.innerHTML = "";
    // Bouton switch clavier
    const switchBtn = document.createElement("button");
    switchBtn.type = "button";
    switchBtn.textContent = isSpecial ? "ABC" : "123?";
    switchBtn.className = "keyboard-switch-btn virtual-keyboard-btn";
    switchBtn.onclick = function () {
      isSpecial = !isSpecial;
      renderKeyboard();
    };
    container.appendChild(switchBtn);
    if (!isSpecial) {
      // Clavier AZERTY avec MAJ
      const layout = [
        ["A", "Z", "E", "R", "T", "Y", "U", "I", "O", "P"],
        ["Q", "S", "D", "F", "G", "H", "J", "K", "L", "M"],
        ["MAJ", "W", "X", "C", "V", "B", "N", "EFFACER"],
        ["ESPACE", "OK"],
      ];
      layout.forEach((row) => {
        const rowDiv = document.createElement("div");
        rowDiv.className = "virtual-keyboard-row";
        row.forEach((key) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "virtual-keyboard-btn";
          if (key === "ESPACE") {
            btn.classList.add("keyboard-space");
            btn.innerHTML =
              '<svg width="32" height="18" viewBox="0 0 32 18"><rect y="7" width="32" height="4" rx="2" fill="#fff" opacity="0.7"/></svg>';
          } else if (key === "MAJ") {
            btn.classList.add("keyboard-shift");
            if (isMaj) btn.classList.add("active");
            btn.innerHTML = isMaj
              ? '<img src="/keyboard_shift_filled_icon_202127.ico" alt="MAJ activée">'
              : '<img src="/keyboard_shift_regular_icon_205207.ico" alt="MAJ désactivée">';
            btn.title = "Majuscule";
          } else if (["EFFACER", "OK"].includes(key)) {
            btn.textContent = key;
          } else {
            btn.textContent = isMaj ? key : key.toLowerCase();
          }
          btn.onclick = function () {
            if (key === "EFFACER") {
              input.value = input.value.slice(0, -1);
            } else if (key === "ESPACE") {
              input.value += " ";
            } else if (key === "OK") {
              envoyerBtn?.click();
            } else if (key === "MAJ") {
              isMaj = !isMaj;
              renderKeyboard();
            } else {
              input.value += isMaj ? key : key.toLowerCase();
            }
            input.dispatchEvent(new Event("input"));
          };
          rowDiv.appendChild(btn);
        });
        container.appendChild(rowDiv);
      });
    } else {
      // Clavier numérique et caractères spéciaux
      const layout = [
        ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
        ["-", "/", ";", ":", "(", ")", "€", "&", "@", '"'],
        [".", "?", ",", "!", "'", "_", "#", "%", "*"],
        ["EFFACER", "ESPACE", "OK"],
      ];
      layout.forEach((row) => {
        const rowDiv = document.createElement("div");
        rowDiv.className = "virtual-keyboard-row";
        row.forEach((key) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "virtual-keyboard-btn";
          if (key === "ESPACE") {
            btn.classList.add("keyboard-space");
            btn.innerHTML =
              '<svg width="32" height="18" viewBox="0 0 32 18"><rect y="7" width="32" height="4" rx="2" fill="#fff" opacity="0.7"/></svg>';
          } else {
            btn.textContent = key;
          }
          btn.onclick = function () {
            if (key === "EFFACER") {
              input.value = input.value.slice(0, -1);
            } else if (key === "ESPACE") {
              input.value += " ";
            } else if (key === "OK") {
              envoyerBtn?.click();
            } else {
              input.value += key;
            }
            input.dispatchEvent(new Event("input"));
          };
          rowDiv.appendChild(btn);
        });
        container.appendChild(rowDiv);
      });
    }
  }
  renderKeyboard();
}
