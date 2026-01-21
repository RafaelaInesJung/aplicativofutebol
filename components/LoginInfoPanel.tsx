import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Colors } from '../constants/Colors';


export const LoginInfoPanel = () => {
    return (
        <View style={styles.container}>
            <Text style={styles.title}>O que é o RollPlay?</Text>
            <Text style={styles.paragraph}>
                RollPlay é um aplicativo para quem joga futebol, futsal ou fut7. Ele oferece um
                espaço onde você pode montar seus times e participar de ligas usando um sistema
                de pontos.
            </Text>
            <Text style={styles.title}>Sistema de Pontos</Text>
            <Text style={styles.paragraph}>
                Cada participante recebe pontos com base em seu desempenho nas partidas. Esses
                pontos são usados para montar os times de forma equilibrada, garantindo que
                jogadores com habilidades complementares sejam agrupados.
            </Text>
            <Text style={styles.title}>Atributos que recebem pontos</Text>
            <Text style={styles.paragraph}>
                • Gols marcados
                • Assistências
                • Defesas
                • Passes precisos
                • Dribles bem-sucedidos
                • Participação em jogadas defensivas
                • Fair play (comportamento)
            </Text>
            <Text style={styles.paragraph}>
                Quanto mais você contribui em cada um desses atributos, mais pontos acumula e
                melhores são as oportunidades de estar em um time competitivo.
            </Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.brand.purple,
        padding: 24,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
        marginLeft: 16,
        maxWidth: 400,
    },
    title: {
        color: Colors.brand.gold,
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    paragraph: {
        color: '#fff',
        fontSize: 14,
        lineHeight: 20,
        marginBottom: 12,
    },
});
