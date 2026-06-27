# Teste automate Selenium — combat-tax-evasion

Suită de teste end-to-end (E2E) pentru aplicația web `combat-tax-evasion`,
scrise în **Java + JUnit 5 + Selenium 4**, folosind pattern-ul **Page Object Model**.

## Stivă tehnologică

| Componentă | Versiune | Rol |
|---|---|---|
| Java (Eclipse Temurin JDK) | 17 | rulare/compilare |
| Apache Maven | 3.9.9 | management dependențe + execuție teste |
| Selenium Java | 4.27.0 | automatizare browser |
| JUnit 5 (Jupiter) | 5.11.3 | framework de testare |
| Google Chrome | 148+ | browser țintă |

> **Notă tehnică:** începând cu Selenium 4.6, driverul de browser (chromedriver) este
> descărcat și configurat automat de **Selenium Manager**, nativ în Selenium. De aceea
> nu mai este folosită biblioteca `WebDriverManager` din versiunile mai vechi ale suitei.

## Structură

```
tests-selenium/
├── pom.xml                                          configurație Maven
└── src/test/
    ├── java/ro/combatevaziune/
    │   ├── pages/                                   Page Objects (selectori + acțiuni)
    │   │   ├── LoginPage.java                       pagina /login
    │   │   └── SignUpPage.java                      pagina /inregistrare
    │   ├── support/                                 utilitare de testare
    │   │   ├── TestConfig.java                      citește credențialele de test
    │   │   └── TestResultLogger.java                afișaj curat + silențiere log Selenium
    │   └── tests/                                   clasele de teste
    │       ├── BaseTest.java                        pornire/oprire browser (clasă de bază)
    │       ├── LoginTest.java                       autentificare
    │       ├── SignUpTest.java                      validări la înregistrare
    │       └── NavigationTest.java                  navigare între paginile de auth
    └── resources/
        ├── test.properties.example                 șablon de credențiale (se versionează)
        └── test.properties                          credențiale reale (gitignored)
```

Toate testele extind `BaseTest`, care pornește și oprește browserul (Chrome) și
expune adresa aplicației. `TestResultLogger` afișează în consolă numele lizibil al
fiecărui test cu statusul (`[TRECUT]` / `[ESUAT]` / `[SARIT]`) și ascunde
avertismentele zgomotoase ale Selenium despre versiunea CDP.

Selectorii din Page Objects se bazează pe atribute `data-testid` din componentele
React (`src/pages/auth/`) — astfel testele rămân stabile la modificări de CSS.

## Cerințe preliminare

- **JDK 17+** și **Maven** instalate și prezente în `PATH`.
  Verificare:
  ```powershell
  java -version
  mvn -version
  ```
- **Google Chrome** instalat.
- **Aplicația pornită** pe `http://localhost:5173` (vezi mai jos).

## Cum rulezi testele

### 1. Pornește aplicația (într-un terminal separat)

```powershell
# din rădăcina proiectului combat-tax-evasion
npm run dev          # servește aplicația pe http://localhost:5173
```

### 2. Rulează testele (în alt terminal)

```powershell
cd tests-selenium

# toate testele
mvn test

# doar o clasă de teste
mvn test "-Dtest=SignUpTest"

# doar un singur test
mvn test "-Dtest=LoginTest#loginCuCredentialeGresite_afiseazaEroare"
```

Rapoartele de execuție se generează în `target/surefire-reports/`.

## Testele existente

| Clasă | Test | Ce verifică | Cont real |
|---|---|---|---|
| `LoginTest` | `loginCuCredentialeGresite_afiseazaEroare` | La credențiale invalide se afișează mesajul de eroare | Nu |
| `LoginTest` | `loginCuCredentialeValide_redirectioneaza` | După login reușit utilizatorul e redirecționat din `/login` | **Da** |
| `SignUpTest` | `paroleNeegale_afiseazaEroare` | La parole care nu corespund se afișează eroare (validare client-side) | Nu |
| `SignUpTest` | `usernamePreaScurt_afiseazaEroare` | La username sub 3 caractere se afișează eroare (validare client-side) | Nu |
| `NavigationTest` | `linkCreeazaCont_ducLaInregistrare` | Linkul „Creează cont" duce la `/inregistrare` | Nu |
| `NavigationTest` | `linkResetareParola_ducLaResetare` | Linkul „Ai uitat parola?" duce la `/resetareParola` | Nu |

Cinci dintre cele șase teste sunt deterministe și nu ating backend-ul Firebase.
Singurul care necesită un cont real este testul de login pozitiv (vezi mai jos).

### Configurarea contului de test (pentru login-ul pozitiv)

Testul `loginCuCredentialeValide_redirectioneaza` are nevoie de un cont care
**există** în Firebase Authentication. Credențialele se citesc, în ordine:

1. variabile de mediu `TEST_USER_EMAIL` / `TEST_USER_PASSWORD`;
2. fișierul `src/test/resources/test.properties` (gitignored).

**Varianta recomandată (fișier — îl completezi o singură dată):**

Creează un cont de test în Firebase Console → Authentication → Users → „Add user",
apoi editează `src/test/resources/test.properties`:

```properties
test.user.email=cont-test@email.com
test.user.password=parola-reala
```

**Varianta cu variabile de mediu (utilă în CI):**

```powershell
# PowerShell
$env:TEST_USER_EMAIL = "cont-test@email.com"
$env:TEST_USER_PASSWORD = "parola-reala"
mvn test
```

Dacă credențialele lipsesc, testul **eșuează** cu un mesaj explicit (nu este sărit).

## Rulare „headless" (fără fereastră de browser)

Pornește testele cu proprietatea `headless`:

```powershell
mvn test "-Dheadless=true"
```

Util pentru rulare în CI sau pe servere fără interfață grafică. Adresa aplicației
poate fi și ea suprascrisă: `mvn test "-DbaseUrl=http://localhost:5173"`.
