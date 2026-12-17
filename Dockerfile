FROM debian:bookworm-slim

RUN apt update \
    && apt install -y sudo git curl zsh tar gh make

ENV HOME=/root
ENV DOTFILES_DIR=${HOME}/.dotfiles
ENV TERM=xterm-256color
ENV COLORTERM=truecolor
WORKDIR ${HOME}

COPY --chown=juftin:juftin . ${DOTFILES_DIR}

RUN DOTFILES_SKIP_AGENTS=1 make -C ${HOME}/.dotfiles bootstrap

SHELL ["/bin/zsh", "-c"]

RUN make -C ${HOME}/.dotfiles deps
RUN apt clean && rm -rf /var/lib/apt/lists/*

RUN /bin/zsh -c "echo exit | script -qec zsh /dev/null >/dev/null"

CMD ["/bin/zsh"]
