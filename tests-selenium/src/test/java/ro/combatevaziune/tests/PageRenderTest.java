package ro.combatevaziune.tests;

import org.junit.jupiter.api.*;
import ro.combatevaziune.pages.LoginPage;
import ro.combatevaziune.pages.ResetPasswordPage;
import ro.combatevaziune.pages.SignUpPage;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Teste de "deep-linking": accesarea directa a fiecarei rute de autentificare
 * trebuie sa randeze pagina corecta (formular + titlu) pentru un vizitator
 * neautentificat. Verifica indirect si garda de ruta RequireGuest.
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class PageRenderTest extends BaseTest {

    @Test
    @Order(1)
    @DisplayName("Accesul direct la /login randeaza pagina de autentificare")
    void rutaLogin_randeazaPaginaCorecta() {
        LoginPage page = new LoginPage(driver, BASE_URL).open();

        assertTrue(page.isEmailFieldVisible(), "Campul de email trebuie sa fie vizibil");
        assertEquals("Autentificare", page.getTitle(), "Titlul paginii de login");
    }

    @Test
    @Order(2)
    @DisplayName("Accesul direct la /inregistrare randeaza pagina de creare cont")
    void rutaInregistrare_randeazaPaginaCorecta() {
        SignUpPage page = new SignUpPage(driver, BASE_URL).open();

        assertTrue(page.isEmailFieldVisible(), "Campul de email trebuie sa fie vizibil");
        assertEquals("Creează cont", page.getTitle(), "Titlul paginii de inregistrare");
    }

    @Test
    @Order(3)
    @DisplayName("Accesul direct la /resetareParola randeaza pagina de resetare")
    void rutaResetare_randeazaPaginaCorecta() {
        ResetPasswordPage page = new ResetPasswordPage(driver, BASE_URL).open();

        assertTrue(page.isEmailFieldVisible(), "Campul de email trebuie sa fie vizibil");
        assertEquals("Resetare parolă", page.getTitle(), "Titlul paginii de resetare");
    }
}
