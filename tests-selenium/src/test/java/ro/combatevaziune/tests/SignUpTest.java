package ro.combatevaziune.tests;

import org.junit.jupiter.api.*;
import ro.combatevaziune.pages.SignUpPage;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Teste pentru validarile din pagina de inregistrare. Acestea verifica logica
 * client-side (nu ating Firebase), deci sunt deterministe si nu cer cont real.
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class SignUpTest extends BaseTest {

    private SignUpPage signUpPage;

    @BeforeEach
    void initPage() {
        signUpPage = new SignUpPage(driver, BASE_URL);
    }

    @Test
    @Order(1)
    @DisplayName("Inregistrare cu nume prea scurt afiseaza eroare")
    void usernamePreaScurt_afiseazaEroare() {
        signUpPage.open();
        signUpPage.register("user@test.com", "ab", "Parola123!", "Parola123!");

        assertEquals("Numele trebuie să aibă minim 3 litere.", signUpPage.getErrorText(),
                "Trebuie semnalat ca numele e prea scurt");
    }

    @Test
    @Order(2)
    @DisplayName("Inregistrare cu parola care nu respecta cerintele afiseaza eroare")
    void parolaSlaba_afiseazaEroare() {
        signUpPage.open();
        // "parola" = doar litere mici: cade pe lungime, majuscula, cifra si caracter special.
        signUpPage.register("user@test.com", "utilizator", "parola", "parola");

        assertEquals("Parola nu respectă toate cerințele de mai jos.", signUpPage.getErrorText(),
                "Trebuie semnalat ca parola nu indeplineste cerintele");
    }

    @Test
    @Order(3)
    @DisplayName("Inregistrare cu parole care nu corespund afiseaza eroare")
    void paroleNeegale_afiseazaEroare() {
        signUpPage.open();
        // Ambele parole respecta cerintele, dar difera intre ele -> ultima validare.
        signUpPage.register("user@test.com", "utilizator", "Parola123!", "Parola123?");

        assertEquals("Parolele nu corespund.", signUpPage.getErrorText(),
                "Trebuie semnalat ca parolele difera");
    }

    @Test
    @Order(4)
    @DisplayName("Campul username elimina automat cifrele, spatiile si simbolurile")
    void usernameSanitizat_pastreazaDoarLitere() {
        signUpPage.open();
        signUpPage.typeUsername("Ana 12!");

        assertEquals("Ana", signUpPage.getUsernameValue(),
                "Sanitizarea de la tastare trebuie sa pastreze doar literele");
    }

    @Test
    @Order(5)
    @DisplayName("Indicatorii regulilor de parola se bifeaza toti la o parola valida")
    void indicatoriParola_seBifeazaLaParolaValida() {
        signUpPage.open();
        assertFalse(signUpPage.arePasswordRulesVisible(),
                "Inainte de a tasta, lista de reguli nu trebuie sa fie afisata");

        signUpPage.typePassword("Parola123!");

        assertTrue(signUpPage.arePasswordRulesVisible(),
                "Dupa tastare, lista de reguli trebuie sa apara");
        assertEquals(5, signUpPage.countPasswordRules(),
                "Trebuie afisate cele 5 reguli de parola");
        assertEquals(5, signUpPage.countMetPasswordRules(),
                "La o parola valida toate cele 5 reguli trebuie bifate");
    }
}
