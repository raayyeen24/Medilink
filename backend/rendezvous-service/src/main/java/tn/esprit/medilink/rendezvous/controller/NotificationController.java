package tn.esprit.medilink.rendezvous.controller;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.rendezvous.config.JwtAuthFilter;
import tn.esprit.medilink.rendezvous.config.JwtUserPrincipal;
import tn.esprit.medilink.rendezvous.entity.NotificationEvent;
import tn.esprit.medilink.rendezvous.service.NotificationService;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService service;

    @GetMapping
    public List<NotificationEvent> listMine(HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.listForUser(principal.userId());
    }

    @PatchMapping("/{id}/read")
    public NotificationEvent markRead(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.markRead(id, principal.userId());
    }

    @PatchMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markAllRead(HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        service.markAllRead(principal.userId());
    }
}
