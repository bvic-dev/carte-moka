"""Petit serveur local du site : http://localhost:4173

    python3 outils/serveur.py

Remplace « python3 -m http.server », qui refuse parfois un fichier quand la page en demande beaucoup d'un coup
(5 demandes en attente au plus) : la page s'affiche alors à moitié. Ne sert que ce dossier, et que sur cet ordinateur.
"""
import functools
import http.server
import pathlib


class Serveur(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True


class Page(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')  # toujours vérifier s'il y a plus récent
        super().end_headers()

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    racine = pathlib.Path(__file__).resolve().parent.parent
    try:
        with Serveur(('127.0.0.1', 4173), functools.partial(Page, directory=str(racine))) as s:
            print('Carte Moka : http://localhost:4173 (Ctrl + C pour arrêter)')
            s.serve_forever()
    except OSError:
        raise SystemExit('Le port 4173 est déjà pris : arrête d’abord l’autre serveur.')
    except KeyboardInterrupt:
        pass
