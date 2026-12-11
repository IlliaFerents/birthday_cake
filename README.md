# 🎂 Привітання з днем народження

Три екрани: інтро з музикою → торт зі свічками (тап або «задути» в мікрофон) → привітання.

## Музика
За бажанням можна додати свій аудіофайл у `assets/music.m4a` і вказати `src="assets/music.m4a"` у `index.html`.

## Налаштування (`script.js`, блок CONFIG)
- `candles`: кількість свічок
- `musicStart`: з якої секунди грає пісня
- `blowSensitivity`: чутливість мікрофона

## Деплой на GitHub Pages
1. Створи репозиторій на GitHub (наприклад, `happy-birthday`).
2. У цій папці:
   ```bash
   git init
   git add .
   git commit -m "Birthday greeting"
   git branch -M main
   git remote add origin https://github.com/<username>/happy-birthday.git
   git push -u origin main
   ```
3. На GitHub: **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**.
4. За 1–2 хв сайт буде тут: `https://<username>.github.io/happy-birthday/`

> Мікрофон працює лише через https (GitHub Pages це забезпечує). Якщо відкрити файл локально, лишається тап по свічках.
